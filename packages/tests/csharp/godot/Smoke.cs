using System;
using Godot;
using Pop.Gpu;

public partial class Smoke : Node
{
    public override void _Ready()
    {
        try
        {
            Run();
            GD.Print("PASS: Godot C# Particle buffer matches PopCodec");
            GetTree().Quit();
        }
        catch (Exception error)
        {
            GD.PushError(error.ToString());
            GetTree().Quit(1);
        }
    }

    private static void Run()
    {
        var rd = RenderingServer.CreateLocalRenderingDevice()
            ?? throw new InvalidOperationException("Vulkan RenderingDevice unavailable");
        try
        {
            using var spirv = new RDShaderSpirV();
            spirv.BytecodeCompute = FileAccess.GetFileAsBytes("res://particle.spv");
            var shader = rd.ShaderCreateFromSpirV(spirv);
            var pipeline = rd.ComputePipelineCreate(shader);

            var bytes = new byte[2 * ParticleCodec.Stride];
            ParticleCodec.WriteAt(bytes, 0, new Particle
            {
                Pos = new(1, 2, 3), Mass = 4, Flags = 5, Vel = new(6, 7),
            });
            ParticleCodec.WriteAt(bytes, 1, new Particle
            {
                Pos = new(8, 9, 10), Mass = 11, Flags = 12, Vel = new(13, 14),
            });
            var buffer = rd.StorageBufferCreate((uint)bytes.Length, bytes);
            using var uniform = new RDUniform
            {
                UniformType = RenderingDevice.UniformType.StorageBuffer,
                Binding = 0,
            };
            uniform.AddId(buffer);
            var uniforms = rd.UniformSetCreate(new Godot.Collections.Array<RDUniform> { uniform }, shader, 0);

            var list = rd.ComputeListBegin();
            rd.ComputeListBindComputePipeline(list, pipeline);
            rd.ComputeListBindUniformSet(list, uniforms, 0);
            rd.ComputeListDispatch(list, 1, 1, 1);
            rd.ComputeListEnd();
            rd.Submit();
            rd.Sync();
            var output = rd.BufferGetData(buffer);
            rd.FreeRid(uniforms);
            rd.FreeRid(buffer);
            rd.FreeRid(pipeline);
            rd.FreeRid(shader);

            var first = ParticleCodec.ReadAt(output, 0);
            var second = ParticleCodec.ReadAt(output, 1);
            var expected = FileAccess.GetFileAsBytes("res://expected.bin");
            if (first.Mass != 4 || second.Mass != 22 || !output.AsSpan().SequenceEqual(expected))
                throw new InvalidOperationException(
                    $"Unexpected readback, masses {first.Mass} and {second.Mass}. Expected {Convert.ToHexString(expected)}, got {Convert.ToHexString(output)}.");
        }
        finally
        {
            rd.Free();
        }
    }
}
