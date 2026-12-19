import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRuntimeCodec } from "@schema-pop/core";
import { exportPlan } from "@schema-pop/exporter";
import { $ } from "bun";
import { buildPlans } from "./fixtures";

// Run with dotnet 8, naga 30, spirv-val and godot-mono on PATH.
// Godot needs a graphical session with Vulkan for RenderingDevice.
const dir = await mkdtemp(join(tmpdir(), "schema-pop-godot-"));
try {
	await cp(join(import.meta.dir, "godot"), dir, { recursive: true });

	const { std430 } = buildPlans();
	const particle = std430.types.find((type) => type.name === "Particle");
	if (!particle?.paddedSize) throw new Error("Missing Particle layout");
	const plan = { ...std430, types: [particle] };
	const stride = particle.paddedSize;
	const codec = createRuntimeCodec(plan).get("Particle");
	const expected = new ArrayBuffer(2 * stride);
	const view = new DataView(expected);
	codec.serialize({ pos: [1, 2, 3], mass: 4, flags: 5, vel: [6, 7] }, view, 0);
	codec.serialize({ pos: [8, 9, 10], mass: 22, flags: 12, vel: [13, 14] }, view, stride);

	await Promise.all([
		Bun.write(join(dir, "Particle.g.cs"), exportPlan(plan, "csharp", { namespace: "Pop.Gpu" })),
		Bun.write(join(dir, "expected.bin"), expected),
		Bun.write(join(dir, "particle.wgsl"), `${exportPlan(plan, "wgsl")}
@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;

@compute @workgroup_size(1)
fn main() {
	particles[1].mass = particles[1].pos.z + f32(particles[1].flags);
}
`),
	]);

	await $`naga --entry-point main particle.wgsl particle.spv`.cwd(dir);
	await $`spirv-val --target-env vulkan1.2 particle.spv`.cwd(dir);
	await $`dotnet build --packages packages --source https://api.nuget.org/v3/index.json`.cwd(dir);
	const result = await $`godot-mono --path ${dir} --rendering-method forward_plus --rendering-driver vulkan --audio-driver Dummy --resolution 320x180 --quit-after 300`.cwd(dir);
	if (!result.text().includes("PASS: Godot C# Particle buffer matches PopCodec")) {
		throw new Error("Godot exited without verifying the Particle buffer");
	}
} finally {
	await rm(dir, { recursive: true, force: true });
}
