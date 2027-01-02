using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

// Protocol v1. Both WebAssembly and the exporter use little-endian 32-bit
// words, column-major matrices, linear colours and unmodified town coordinates.
sealed class WonderlandScene : IDisposable
{
    const int TexturePacket = 1, MeshPacket = 2, ReleasePacket = 3, FramePacket = 4;
    const int Unlit = 1, Transparent = 2, NoDepthWrite = 4, NoFog = 8, Ocean = 16,
        Sky = 32, NoDepthTest = 64, ClampU = 128, ClampV = 256, Coat = 512,
        Cast = 1024, Gloss = 2048, Receive = 4096, FrontOnly = 8192;

    readonly Dictionary<int, Mesh> meshes = new();
    readonly Dictionary<int, Texture2D> textures = new();
    readonly Camera camera;
    readonly Light sun;
    readonly Shader surface = LoadShader("WPTown"), sky = LoadShader("WPSky"), water = LoadShader("WPSea");
    readonly Texture2D waves = MakeWaves();
    readonly List<Batch> batches = new();
    int count;
    public bool HasFrame => count > 0;

    static Shader LoadShader(string name)
    {
        var shader = Resources.Load<Shader>(name);
        if (!shader || !shader.isSupported) throw new NotSupportedException("Unsupported shader " + name);
        return shader;
    }

    public WonderlandScene(Camera camera)
    {
        this.camera = camera;
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.renderingPath = RenderingPath.Forward;
        camera.allowMSAA = true;
        QualitySettings.antiAliasing = Application.isMobilePlatform ? 2 : 4;
        QualitySettings.shadows = ShadowQuality.All;
        QualitySettings.shadowResolution = ShadowResolution.High;
        QualitySettings.shadowDistance = 100;
        sun = new GameObject("Wonderland sun").AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.shadows = LightShadows.Soft;
        sun.shadowBias = .035f;
        sun.shadowNormalBias = .3f;
        sun.shadowStrength = .85f;
        RenderSettings.sun = sun;
    }

    // Noise for the swells and foam. Two independent, repeating, mipmapped
    // channels with the same seed as the town's ocean.
    static Texture2D MakeWaves()
    {
        const int side = 128;
        var noise = new Texture2D(side, side, TextureFormat.RGBA32, true, true);
        var pixels = new Color32[side * side];
        long seed = 31;
        byte Rand() => (byte)(((seed = seed * 16807 % 2147483647) * 256) / 2147483647);
        for (int i = 0; i < pixels.Length; ++i) pixels[i] = new Color32(Rand(), Rand(), 0, 255);
        noise.SetPixels32(pixels);
        noise.filterMode = FilterMode.Trilinear;
        noise.Apply(true, true);
        return noise;
    }

    // Validate slices before reading them. A packet can contain a large vertex
    // buffer, so avoid BinaryReader loops and per-packet array allocations.
    ref struct Packet
    {
        public ReadOnlySpan<byte> bytes;
        public ReadOnlySpan<byte> Take(int n)
        {
            var slice = bytes.Slice(0, n);
            bytes = bytes.Slice(n);
            return slice;
        }
        public int Int() => MemoryMarshal.Read<int>(Take(4));
        public float Float() => MemoryMarshal.Read<float>(Take(4));
        public Vector3 Vec3() => MemoryMarshal.Read<Vector3>(Take(12));
        public Vector4 Vec4() => MemoryMarshal.Read<Vector4>(Take(16));
        public Matrix4x4 Matrix() => MemoryMarshal.Read<Matrix4x4>(Take(64));
    }

    public bool Accept(byte[] buffer, int size)
    {
        var packet = new Packet { bytes = buffer.AsSpan(0, size) };
        int type = packet.Int();
        switch (type)
        {
            case TexturePacket: ReadTexture(ref packet, buffer); break;
            case MeshPacket: ReadMesh(ref packet); break;
            case ReleasePacket:
                int kind = packet.Int(), id = packet.Int();
                if (kind == TexturePacket) Release(textures, id);
                else if (kind == MeshPacket) Release(meshes, id);
                else throw new InvalidDataException("Invalid Wonderland+ resource kind.");
                break;
            case FramePacket: ReadFrame(ref packet); break;
            default: throw new InvalidDataException("Invalid Wonderland+ packet.");
        }
        if (!packet.bytes.IsEmpty) throw new InvalidDataException("Wrong Wonderland+ packet size.");
        return type == FramePacket;
    }

    static void Release<T>(Dictionary<int, T> resources, int id) where T : Object
    {
        if (!resources.TryGetValue(id, out T item)) return;
        Object.Destroy(item);
        resources.Remove(id);
    }

    void ReadTexture(ref Packet p, byte[] buffer)
    {
        int id = p.Int(), width = p.Int(), height = p.Int();
        if (width < 1 || height < 1 || width > SystemInfo.maxTextureSize || height > SystemInfo.maxTextureSize)
            throw new InvalidDataException("Unsupported Wonderland+ texture size.");
        int length = checked(width * height * 4);
        p.Take(length);
        Release(textures, id);
        bool palette = width <= 4 && height <= 4;
        var texture = new Texture2D(width, height, TextureFormat.RGBA32, !palette, false);
        textures[id] = texture;
        texture.SetPixelData(buffer, 0, 16);
        texture.filterMode = palette ? FilterMode.Point : FilterMode.Trilinear;
        texture.anisoLevel = palette ? 0 : 8;
        texture.Apply(!palette, true);
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Vertex
    {
        public Vector3 position, normal;
        public Vector4 colour;
        public Vector2 uv;
    }
    static readonly VertexAttributeDescriptor[] Layout =
    {
        new(VertexAttribute.Position, VertexAttributeFormat.Float32, 3),
        new(VertexAttribute.Normal, VertexAttributeFormat.Float32, 3),
        new(VertexAttribute.Color, VertexAttributeFormat.Float32, 4),
        new(VertexAttribute.TexCoord0, VertexAttributeFormat.Float32, 2),
    };
    Vertex[] vertices = Array.Empty<Vertex>();
    int[] indices = Array.Empty<int>();

    void ReadMesh(ref Packet p)
    {
        int id = p.Int(), n = p.Int(), indexCount = p.Int();
        var data = p.Take(checked(n * 48));
        var faces = p.Take(checked(indexCount * 4));
        if (n == 0 || indexCount % 3 != 0) throw new InvalidDataException("Invalid Wonderland+ geometry.");
        if (!meshes.TryGetValue(id, out Mesh mesh)) meshes[id] = mesh = new Mesh();
        // A posed character keeps its topology. Only the deformed vertex
        // stream crosses the bridge after the first upload.
        if (indexCount != 0)
        {
            mesh.Clear(false);
            mesh.indexFormat = n > 65535 ? IndexFormat.UInt32 : IndexFormat.UInt16;
            mesh.SetVertexBufferParams(n, Layout);
        }
        else if (mesh.vertexCount != n) throw new InvalidDataException("Missing Wonderland+ mesh topology.");
        if (n > vertices.Length) vertices = new Vertex[n];
        MemoryMarshal.Cast<byte, Vertex>(data).CopyTo(vertices);
        mesh.SetVertexBufferData(vertices, 0, 0, n);
        if (indexCount != 0)
        {
            if (indexCount > indices.Length) indices = new int[indexCount];
            MemoryMarshal.Cast<byte, int>(faces).CopyTo(indices);
            mesh.SetIndices(indices, 0, indexCount, MeshTopology.Triangles, 0, false);
        }
        mesh.RecalculateBounds();
    }

    static readonly int Horizon = Shader.PropertyToID("_WPHorizon"), Fog = Shader.PropertyToID("_WPFog"),
        Ambient = Shader.PropertyToID("_WPAmbient"), Sun = Shader.PropertyToID("_WPSun"),
        SunDirection = Shader.PropertyToID("_WPLight");

    void ReadFrame(ref Packet p)
    {
        Matrix4x4 view = p.Matrix(), projection = p.Matrix(), eye = view.inverse;
        Vector3 horizon = p.Vec3();
        float near = p.Float(), far = p.Float();
        Vector3 ambient = p.Vec3(), direction = p.Vec3(), colour = p.Vec3();
        int night = p.Int();
        camera.transform.SetPositionAndRotation(eye.GetColumn(3),
            Quaternion.LookRotation(-eye.GetColumn(2), eye.GetColumn(1)));
        camera.nearClipPlane = projection.m23 / (projection.m22 - 1f);
        camera.farClipPlane = projection.m23 / (projection.m22 + 1f);
        // The native view and projection preserve the Three.js raycaster's
        // exact pixels, including portrait aspect changes, zoom and the lift.
        camera.worldToCameraMatrix = view;
        camera.projectionMatrix = projection;
        camera.backgroundColor = new Color(horizon.x, horizon.y, horizon.z).gamma;
        sun.transform.rotation = Quaternion.LookRotation(-direction);
        Shader.SetGlobalVector(Horizon, horizon);
        Shader.SetGlobalVector(Fog, new Vector4(near, far, night, 0));
        Shader.SetGlobalVector(Ambient, ambient);
        Shader.SetGlobalVector(Sun, colour);
        Shader.SetGlobalVector(SunDirection, direction);

        count = p.Int();
        if (count < 0 || count > p.bytes.Length / 128) throw new InvalidDataException("Invalid draw list.");
        for (int i = 0; i < count; ++i)
        {
            if (i == batches.Count) batches.Add(new Batch());
            Batch batch = batches[i];
            batch.mesh = meshes[p.Int()];
            int texture = p.Int(), flags = p.Int();
            var shader = (flags & Sky) != 0 ? sky : (flags & Ocean) != 0 ? water : surface;
            batch.Read(ref p, shader, flags, texture == 0 ? Texture2D.whiteTexture : textures[texture], waves);
        }
    }

    sealed class Batch
    {
        static readonly int Tint = Shader.PropertyToID("_Tint"), Glow = Shader.PropertyToID("_Glow"),
            UV = Shader.PropertyToID("_UV"), Map = Shader.PropertyToID("_MainTex");
        public Mesh mesh;
        public Material material;
        int flags = -1, instances;
        Matrix4x4[] transforms = Array.Empty<Matrix4x4>();

        void Configure(Shader shader, int next, Texture2D waves)
        {
            flags = next;
            if (material == null) material = new Material(shader);
            if (material.shader != shader) material.shader = shader;
            material.renderQueue = -1;
            material.enableInstancing = SystemInfo.supportsInstancing && (flags & (Sky | Ocean)) == 0;
            if ((flags & Sky) != 0) return;
            if ((flags & Ocean) != 0) { material.SetTexture("_Waves", waves); return; }
            bool blend = (flags & Transparent) != 0;
            material.renderQueue = (flags & NoDepthTest) != 0 ? 4000 : blend ? 3000 : 2000;
            material.SetInt("_Src", (int)(blend ? BlendMode.SrcAlpha : BlendMode.One));
            material.SetInt("_Dst", (int)(blend ? BlendMode.OneMinusSrcAlpha : BlendMode.Zero));
            material.SetInt("_Write", (flags & NoDepthWrite) == 0 ? 1 : 0);
            material.SetInt("_Test", (int)((flags & NoDepthTest) == 0 ? CompareFunction.LessEqual : CompareFunction.Always));
            // The shared camera keeps Three's counterclockwise front faces.
            material.SetInt("_Cull", (int)((flags & FrontOnly) != 0 ? CullMode.Front : CullMode.Off));
            float Bit(int bit) => (flags & bit) == 0 ? 0 : 1;
            material.SetVector("_Style", new Vector4(Bit(Unlit), Bit(NoFog), Bit(Gloss), Bit(Receive)));
            material.SetVector("_Sample", new Vector4(Bit(ClampU), Bit(ClampV), Bit(Coat), blend ? 1 : 0));
        }

        public void Read(ref Packet p, Shader shader, int next, Texture2D map, Texture2D waves)
        {
            if (flags != next) Configure(shader, next, waves);
            Vector4 tint = p.Vec4(), glow = p.Vec4(), uv = p.Vec4();
            if ((flags & Sky) == 0)
            {
                material.SetTexture(Map, map);
                material.SetVector(Tint, tint);
                material.SetVector(Glow, glow);
                material.SetVector(UV, uv);
            }
            instances = p.Int();
            if (instances < 1) throw new InvalidDataException("Empty Wonderland+ batch.");
            var data = p.Take(checked(instances * 64));
            if (instances > transforms.Length) transforms = new Matrix4x4[instances];
            MemoryMarshal.Cast<byte, Matrix4x4>(data).CopyTo(transforms);
        }

        // Large terrain chunks and village buildings store world coordinates
        // in their vertices. Their origins can be hundreds of metres behind
        // the camera. Derive the AABB from the actual transformed geometry.
        static Bounds WorldBounds(Bounds bounds, Matrix4x4 transform)
        {
            Vector3 e = bounds.extents;
            Vector3 extents = new(
                Mathf.Abs(transform.m00) * e.x + Mathf.Abs(transform.m01) * e.y + Mathf.Abs(transform.m02) * e.z,
                Mathf.Abs(transform.m10) * e.x + Mathf.Abs(transform.m11) * e.y + Mathf.Abs(transform.m12) * e.z,
                Mathf.Abs(transform.m20) * e.x + Mathf.Abs(transform.m21) * e.y + Mathf.Abs(transform.m22) * e.z);
            return new Bounds(transform.MultiplyPoint3x4(bounds.center), 2 * extents);
        }

        public void Draw(Camera camera)
        {
            if (!mesh) return;
            var rp = new RenderParams(material)
            {
                camera = camera,
                shadowCastingMode = (flags & Cast) == 0 ? ShadowCastingMode.Off : ShadowCastingMode.TwoSided,
                receiveShadows = (flags & Receive) != 0,
                lightProbeUsage = LightProbeUsage.Off,
                reflectionProbeUsage = ReflectionProbeUsage.Off,
            };
            if (instances == 1 || !material.enableInstancing)
            {
                for (int i = 0; i < instances; ++i)
                {
                    rp.worldBounds = (flags & Sky) != 0
                        ? new Bounds(camera.transform.position, Vector3.one * 1800f)
                        : WorldBounds(mesh.bounds, transforms[i]);
                    Graphics.RenderMesh(rp, mesh, 0, transforms[i]);
                }
                return;
            }
            // Two matrices per instance fit within the minimum 16 KiB WebGL 2
            // uniform block size. The shader declares the same batch limit.
            const int limit = 96;
            for (int i = 0; i < instances; i += limit)
                Graphics.RenderMeshInstanced(rp, mesh, 0, transforms, Math.Min(limit, instances - i), i);
        }
    }

    public void Draw()
    {
        for (int i = 0; i < count; ++i) batches[i].Draw(camera);
    }

    public void Dispose()
    {
        foreach (var batch in batches) Object.Destroy(batch.material);
        foreach (var mesh in meshes.Values) Object.Destroy(mesh);
        foreach (var texture in textures.Values) Object.Destroy(texture);
        Object.Destroy(waves);
        Object.Destroy(sun.gameObject);
    }
}
