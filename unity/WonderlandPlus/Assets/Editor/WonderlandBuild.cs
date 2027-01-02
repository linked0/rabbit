using System;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

// scripts/build-wonderland-plus.sh generates the scene from source on each build.
public static class WonderlandBuild
{
    public static void WebGL()
    {
        var output = Environment.GetEnvironmentVariable("WONDERLAND_BUILD_PATH");
        if (!Application.isBatchMode || string.IsNullOrEmpty(output))
            throw new BuildFailedException("Run scripts/build-wonderland-plus.sh to build Wonderland+.");
        if (!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL))
            throw new BuildFailedException("Install Web Build Support for this Unity Editor.");

        PlayerSettings.companyName = "Jayverse";
        PlayerSettings.productName = "WonderlandPlus";
        PlayerSettings.colorSpace = ColorSpace.Linear;
        // Match Rabbit Hole's portable .unityweb files. Next's public/
        // directory does not provide Content-Encoding for precompressed files.
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
        PlayerSettings.WebGL.decompressionFallback = true;
        PlayerSettings.WebGL.nameFilesAsHashes = false;
        PlayerSettings.WebGL.threadsSupport = false;
        PlayerSettings.WebGL.closeOnQuit = false;
        PlayerSettings.WebGL.initialMemorySize = 128;

        // Materials are created at runtime. Unity otherwise strips instancing
        // variants because the generated scene contains no static renderers.
        using (var graphics = new SerializedObject(GraphicsSettings.GetGraphicsSettings()))
        {
            var stripping = graphics.FindProperty("m_InstancingStripping");
            if (stripping == null)
                throw new BuildFailedException("Cannot configure instancing for this Unity version.");
            stripping.intValue = 2; // Keep All
            graphics.ApplyModifiedPropertiesWithoutUndo();
        }

        const string scenePath = "Assets/Wonderland.generated.unity";
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var root = new GameObject("Wonderland+", typeof(Camera), typeof(WonderlandPlayer));
        root.tag = "MainCamera";
        root.GetComponent<Camera>().allowHDR = false;
        if (!EditorSceneManager.SaveScene(scene, scenePath))
            throw new BuildFailedException("Could not save the Wonderland+ scene.");
        AssetDatabase.SaveAssets();

        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { scenePath },
            target = BuildTarget.WebGL,
            locationPathName = output,
            options = BuildOptions.StrictMode,
        });
        if (report.summary.result != BuildResult.Succeeded)
            throw new BuildFailedException($"Wonderland+ build failed with {report.summary.totalErrors} errors.");
    }
}
