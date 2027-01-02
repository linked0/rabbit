Shader "Wonderland/Sea"
{
    Properties
    {
        [NoScaleOffset] _MainTex ("Coast", 2D) = "white" {}
        [NoScaleOffset] _Waves ("Waves", 2D) = "gray" {}
        _UV ("Ship position and course", Vector) = (0,0,1,0)
        _Glow ("Time", Vector) = (0,0,0,0)
    }
    SubShader
    {
        Cull Off
        Pass
        {
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            sampler2D _MainTex, _Waves;
            float4 _UV, _Glow;
            float3 _WPHorizon, _WPFog;
            struct Pixel
            {
                float4 pos : SV_POSITION;
                float4 worldDepth : TEXCOORD0;
            };
            Pixel vert(appdata_base v)
            {
                Pixel o;
                o.pos = UnityObjectToClipPos(v.vertex);
                o.worldDepth = float4(mul(unity_ObjectToWorld, v.vertex).xyz, o.pos.w);
                return o;
            }

            // The coast contour, liner and clock come from ocean.ts, so the
            // wake follows the ship and reduced motion freezes the surf too.
            float4 frag(Pixel i) : SV_Target
            {
                float night = _WPFog.z, t = _Glow.x;
                float3 view = normalize(_WorldSpaceCameraPos.xyz - i.worldDepth.xyz);
                float2 p = i.worldDepth.xz;
                float2 uv = (p + float2(256,448)) / float2(512,608);
                float depth = 48.0 * LinearToGammaSpaceExact(tex2D(_MainTex, clamp(uv,.002,.998)).r);
                float2 swell = tex2D(_Waves, (p + t * float2(.42,.7)) * float2(.00085,.0016)).rg - .5;
                float2 wave = tex2D(_Waves, (p + 2.0 * swell + t * float2(-.4,.52)) * float2(.0025,.008)).rg - .5;
                float2 wind = tex2D(_Waves, (p + .3 * wave + t * float2(.24,.18)) * float2(.009,.038)).rg - .5;
                float ridge = .55 * wave.x + .45 * wind.x + .18 * swell.y;
                float bed = depth + 7.0 * swell.x + 2.0 * wave.y;
                float3 shoal = lerp(float3(.21,.87,.68), float3(.023,.56,.58), smoothstep(0.0,14.0,bed));
                float3 sea = lerp(shoal, float3(.018,.21,.47), smoothstep(7.0,46.0,bed));
                sea *= 1.0 + .22 * swell.y + .24 * ridge;
                sea *= lerp(float3(1,1,1), float3(.21,.2,.36), night);
                float2 sun = normalize(lerp(float2(-45,26), float2(.12,-1), night));
                float glare = smoothstep(.36,1.0,dot(-view.xz, sun));
                float sparkle = smoothstep(.35 - glare * .12, .43 - glare * .09, ridge);
                float3 sky = lerp(float3(.55,.84,.97), float3(.065,.11,.25), night);
                sea = lerp(sea, sky, .42 * (1.0 - smoothstep(.01,.18,view.y)) + .12 * smoothstep(.1,.3,ridge));

                float d = depth + 1.7 * swell.x + .94 * wave.y + .44 * wind.y;
                float tide = sin(t * 1.22 + 3.0 * swell.y);
                float foam = 1.0 - smoothstep(.05,1.22,d - .46 * tide);
                float crest = sin(.98 * d + t * 1.64 + swell.y);
                foam += (1.0 - smoothstep(1.0,10.0,d)) * smoothstep(.72,1.0,crest) * (.62 + wind.x);

                float2 delta = p - _UV.xy;
                float aft = 39.0 - dot(delta, _UV.zw);
                float side = abs(dot(delta, float2(-_UV.w, _UV.z)));
                float span = min(aft * .55, 5.5) + max(0.0, aft - 10.0) * .14;
                float trail = smoothstep(0.0,5.0,aft) * (1.0 - smoothstep(48.0,132.0,aft));
                float bow = 1.0 - smoothstep(.1,2.6,abs(side - span + wave.x * 2.5 + wind.y));
                float wash = smoothstep(68.0,78.0,aft) * (1.0 - smoothstep(0.0,12.0,side));
                float hull = smoothstep(0.0,10.0,aft) * (1.0 - smoothstep(71.0,76.0,aft));
                sea *= 1.0 - .39 * (1.0 - smoothstep(5.0,9.0,side)) * hull;
                sea += night * hull * (1.0 - smoothstep(5.0,16.0,side)) * smoothstep(.07,.34,ridge) * float3(.34,.15,.03);
                foam += trail * (bow + wash) * (.64 + wave.y + wind.y);
                float3 light = lerp(float3(1,.99,.89), float3(.36,.58,.86), night);
                sea = lerp(sea, light, clamp(foam + sparkle * (.57 + .35 * glare), 0.0, .96));
                return float4(lerp(sea, _WPHorizon, smoothstep(_WPFog.x, _WPFog.y, i.worldDepth.w)), 1.0);
            }
            ENDCG
        }
    }
}
