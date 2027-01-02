using System;
using System.IO;
using System.Runtime.InteropServices;
using UnityEngine;

// R3F runs the game and hit tests. Unity owns the visible camera, resources
// and draws. Meshes, textures and frames arrive in order on the same thread.
[RequireComponent(typeof(Camera))]
public sealed class WonderlandPlayer : MonoBehaviour
{
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern int WP_Peek();
    [DllImport("__Internal")] static extern int WP_Read(IntPtr address, int size);
    [DllImport("__Internal")] static extern void WP_Ready();
    [DllImport("__Internal")] static extern void WP_Fail(string message);
#else
    static int WP_Peek() => 0;
    static int WP_Read(IntPtr address, int size) => 0;
    static void WP_Ready() {}
    static void WP_Fail(string message) {}
#endif

    WonderlandScene scene;
    byte[] buffer = Array.Empty<byte>();
    GCHandle pinned;
    bool announced;

    void Start()
    {
        try
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            // Focus stays on the game's HTML controls outside the iframe.
            Application.runInBackground = true;
            WebGLInput.captureAllKeyboardInput = false;
#endif
            scene = new WonderlandScene(GetComponent<Camera>());
        }
        catch (Exception e) { Fail(e); }
    }

    void Update()
    {
        try
        {
            // Yield between uploads on a room change. Reuse the previous draw
            // list while waiting for the browser to finish sending a frame.
            double deadline = Time.realtimeSinceStartupAsDouble + .008;
            do
            {
                int size = WP_Peek();
                if (size == 0) break;
                if (size < 4 || size > 128 * 1024 * 1024 || size % 4 != 0)
                    throw new InvalidDataException("Invalid Wonderland+ packet length.");
                if (size > buffer.Length)
                {
                    if (pinned.IsAllocated) pinned.Free();
                    buffer = new byte[Mathf.NextPowerOfTwo(size)];
                    pinned = GCHandle.Alloc(buffer, GCHandleType.Pinned);
                }
                IntPtr address = pinned.AddrOfPinnedObject();
                if (WP_Read(address, size) == 0) break;
                if (scene.Accept(buffer, size)) break;
            }
            while (Time.realtimeSinceStartupAsDouble < deadline);
            scene.Draw();
        }
        catch (Exception e) { Fail(e); }
    }

    // Built-in RP calls this after the camera has drawn its first complete
    // frame. During loading the page keeps the playable preview in view.
    void OnPostRender()
    {
        if (!announced && enabled && scene != null && scene.HasFrame)
        {
            announced = true;
            WP_Ready();
        }
    }

    void Fail(Exception e)
    {
        enabled = false;
        Debug.LogException(e);
        WP_Fail(e.Message);
    }

    void OnDestroy()
    {
        if (pinned.IsAllocated) pinned.Free();
        scene?.Dispose();
    }
}
