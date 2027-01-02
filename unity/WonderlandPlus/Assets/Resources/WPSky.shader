Shader "Wonderland/Sky"
{
    SubShader
    {
        Tags { "Queue"="Background" }
        Cull Off
        ZWrite Off
        ZTest LEqual
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.5
            #include "UnityCG.cginc"
            float3 _WPHorizon, _WPFog;
            struct Pixel
            {
                float4 pos : SV_POSITION;
                float3 ray : TEXCOORD0;
            };
            Pixel vert(appdata_base v)
            {
                Pixel o;
                o.ray = v.vertex.xyz;
                o.pos = mul(UNITY_MATRIX_VP, float4(o.ray, 0.0));
                o.pos.z = 0.999999 * o.pos.w;
                return o;
            }
            float4 frag(Pixel i) : SV_Target
            {
                float night = _WPFog.z;
                float3 d = normalize(i.ray);
                // Linear RGB for the daylight gradient in app/live/town/sky.tsx.
                float3 middle = lerp(float3(.23455,.59062,.88792), float3(.0123,.0252,.117), night);
                float3 high = lerp(float3(.08866,.30054,.73046), float3(.0052,.0065,.0369), night);
                float3 col = lerp(_WPHorizon, middle, smoothstep(0.0,.31,d.y));
                col = lerp(col, high, smoothstep(.21,.85,d.y));
                if (night > .5 && d.y > .05)
                {
                    // A stationary star field anchored to directions on the dome.
                    float2 st = d.xz / (1.0 + d.y) * 138.0;
                    float seed = frac(sin(dot(floor(st), float2(62.17,19.31))) * 4375.17);
                    col += step(.98, seed) * (1.0 - smoothstep(.04,.16,length(frac(st) - .5)));
                }
                float3 light = normalize(lerp(float3(-45,54,26), float3(.12,.31,-1), night));
                float dist = distance(d, light);
                float3 halo = lerp(float3(1,.888,.552), float3(.296,.624,1), night);
                col += halo * (.22 * exp(-4.0 * dist) + .46 * exp(-21.0 * dist));
                col = lerp(float3(1,.97,.84), col, smoothstep(.038,.041,dist));
                return float4(col, 1);
            }
            ENDCG
        }
    }
}
