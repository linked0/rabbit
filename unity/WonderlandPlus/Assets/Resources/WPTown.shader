Shader "Wonderland/Town"
{
    Properties
    {
        [NoScaleOffset] _MainTex ("Paint", 2D) = "white" {}
        _UV ("Scale, offset", Vector) = (1,1,0,0)
        _Tint ("Tint, opacity", Vector) = (1,1,1,1)
        _Glow ("Emission, cutoff", Vector) = (0,0,0,0)
        _Style ("Unlit, clear, gloss, shadows", Vector) = (0,0,0,1)
        _Sample ("Clamp U, V, coat, blend", Vector) = (0,0,0,0)
        _Src ("Source blend", Float) = 1
        _Dst ("Destination blend", Float) = 0
        _Write ("Depth write", Float) = 1
        _Test ("Depth test", Float) = 4
        _Cull ("Cull mode", Float) = 0
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Cull [_Cull]
        CGINCLUDE
        #include "UnityCG.cginc"
        sampler2D _MainTex;
        float4 _MainTex_TexelSize, _Tint, _UV, _Glow, _Style, _Sample;
        float2 paintUV(float2 uv)
        {
            float2 edge = abs(_MainTex_TexelSize.xy) * 0.5;
            uv = uv * _UV.xy + _UV.zw;
            return lerp(uv, clamp(uv, edge, 1.0 - edge), _Sample.xy);
        }
        ENDCG

        Pass
        {
            Tags { "LightMode"="ForwardBase" }
            Blend [_Src] [_Dst]
            ZWrite [_Write]
            ZTest [_Test]
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fwdbase nolightmap nodirlightmap nodynlightmap novertexlight
            #pragma multi_compile_instancing
            #pragma instancing_options forcemaxcount:96
            #include "Lighting.cginc"
            #include "AutoLight.cginc"
            float3 _WPAmbient, _WPSun, _WPLight, _WPHorizon, _WPFog;
            struct Pixel
            {
                float4 pos : SV_POSITION;
                float2 uv : TEXCOORD0;
                float3 normal : TEXCOORD1;
                float4 worldDepth : TEXCOORD2;
                float4 tint : COLOR0;
                SHADOW_COORDS(3)
            };
            Pixel vert(appdata_full v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                Pixel o;
                o.pos = UnityObjectToClipPos(v.vertex);
                o.worldDepth = float4(mul(unity_ObjectToWorld, v.vertex).xyz, o.pos.w);
                o.uv = v.texcoord.xy;
                o.tint = v.color;
                o.normal = UnityObjectToWorldNormal(v.normal);
                TRANSFER_SHADOW(o)
                return o;
            }
            float4 frag(Pixel i) : SV_Target
            {
                float4 texel = tex2D(_MainTex, paintUV(i.uv));
                float alpha = texel.a * i.tint.a * _Tint.a;
                clip(alpha - _Glow.a);
                // Certain character textures store the costume dye mask in A.
                float dye = lerp(1.0, saturate(texel.a * 2.0 - 1.0), _Sample.z);
                float3 col = texel.rgb * i.tint.rgb * lerp(float3(1,1,1), _Tint.rgb, dye);
                if (_Style.x < 0.5)
                {
                    float3 eye = normalize(_WorldSpaceCameraPos.xyz - i.worldDepth.xyz);
                    float3 n = normalize(i.normal);
                    if (dot(n, eye) < 0.0) n = -n;
                    float shadow = lerp(1.0, SHADOW_ATTENUATION(i), _Style.w);
                    // A soft blue skylight and warm bounce beneath the trees.
                    float3 hemi = lerp(float3(1.03,0.95,0.85), float3(0.95,1.02,1.10), n.y * 0.5 + 0.5);
                    float diffuse = saturate(dot(n, _WPLight));
                    col *= (_WPAmbient * hemi + _WPSun * diffuse * shadow) / UNITY_PI;
                    float shine = saturate(dot(n, normalize(eye + _WPLight)));
                    col += _Style.z * _WPSun * shadow * 0.45 * pow(shine, 44.0);
                }
                col += _Glow.rgb;
                float mist = smoothstep(_WPFog.x, _WPFog.y, i.worldDepth.w);
                return float4(lerp(col, _WPHorizon, mist * (1.0 - _Style.y)), lerp(1.0, alpha, _Sample.w));
            }
            ENDCG
        }
        Pass
        {
            Tags { "LightMode"="ShadowCaster" }
            ZWrite On
            ZTest LEqual
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex shadowVert
            #pragma fragment shadowFrag
            #pragma multi_compile_shadowcaster
            #pragma multi_compile_instancing
            #pragma instancing_options forcemaxcount:96
            struct ShadowPixel
            {
                V2F_SHADOW_CASTER;
                float2 uv : TEXCOORD1;
            };
            ShadowPixel shadowVert(appdata_base v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                ShadowPixel o;
                o.uv = v.texcoord.xy;
                TRANSFER_SHADOW_CASTER_NORMALOFFSET(o)
                return o;
            }
            float4 shadowFrag(ShadowPixel i) : SV_Target
            {
                clip(tex2D(_MainTex, paintUV(i.uv)).a * _Tint.a - _Glow.a);
                SHADOW_CASTER_FRAGMENT(i)
            }
            ENDCG
        }
    }
}
