// Hand-written checks against the generated codecs of csharp/fixtures.ts.
// Values built here in C# are written to `cs_*.bin`; the test decodes them with
// PopCodec and compares bytes with PopCodec's own encoding of the same values.
using System;
using System.Buffers.Binary;
using System.IO;
using System.Numerics;
using Pop.Std430;
using Bits = Pop.Bits;
using Packed = Pop.Packed;

public static class Checks
{
	static void Assert(bool condition, string what)
	{
		if (!condition) throw new Exception("check failed: " + what);
	}

	static void Throws<TEx>(Action action, string messagePart) where TEx : Exception
	{
		try
		{
			action();
		}
		catch (TEx e)
		{
			Assert(e.Message.Contains(messagePart), $"{typeof(TEx).Name} '{e.Message}' should mention '{messagePart}'");
			return;
		}
		throw new Exception($"check failed: expected {typeof(TEx).Name} mentioning '{messagePart}'");
	}

	static bool All(byte[] buf, int from, int to, byte value)
	{
		for (int i = from; i < to; i++) if (buf[i] != value) return false;
		return true;
	}

	// Same values as RECORDS in fixtures.ts.
	static readonly Particle P0 = new() { Pos = new Vector3(1.5f, -2.25f, 3f), Mass = 0.5f, Flags = 0xdeadbeef, Vel = new Vector2(4f, -8f) };
	static readonly Particle P1 = new() { Pos = new Vector3(-1f, 0.125f, 1024f), Mass = 7.75f, Flags = 3, Vel = new Vector2(0.5f, 0.25f) };
	static readonly Force F = new()
	{
		Field = ForceField.Vortex,
		Enabled = true,
		Pos = new Vector2(10f, -20f),
		Force_ = new Vector2(0.5f, 9.75f),
		ObjectId = 42,
		Strength = 2.5f,
	};

	public static void Run(string dir)
	{
		// C# writes, PopCodec reads (compared in the test).
		var particles = new byte[ParticleCodec.Stride * 2];
		ParticleCodec.WriteAt(particles, 0, P0);
		ParticleCodec.WriteAt(particles, 1, P1);
		File.WriteAllBytes(Path.Combine(dir, "cs_particles.bin"), particles);

		var objects = new byte[GameObjectCodec.Stride * 2];
		GameObjectCodec.WriteAt(objects, 0, GameObject.FromNone());
		GameObjectCodec.WriteAt(objects, 1, GameObject.FromForce(F));
		File.WriteAllBytes(Path.Combine(dir, "cs_objects.bin"), objects);

		// Union: the tag and the payload sit where the shader looks for them.
		Assert(objects[GameObjectCodec.TagOffset] == (byte)GameObjectTag.None, "none tag");
		Assert(All(objects, 1, GameObjectCodec.Stride, 0), "none variant leaves the rest zeroed");
		Assert(objects[GameObjectCodec.Stride + GameObjectCodec.TagOffset] == (byte)GameObjectTag.Force, "force tag");
		var payload = objects.AsSpan(GameObjectCodec.Stride + GameObjectCodec.PayloadOffset);
		Assert(ForceCodec.ReadObjectId(payload) == 42, "force payload at PayloadOffset");
		Assert(GameObjectCodec.ReadAt(objects, 1) == GameObject.FromForce(F), "union round trip");
		var badTag = (byte[])objects.Clone();
		badTag[0] = 9;
		Throws<InvalidDataException>(() => GameObjectCodec.Read(badTag), "unknown tag 9");

		// Too-short buffers fail before anything is written.
		var tooShort = new byte[ParticleCodec.Size - 1];
		Array.Fill(tooShort, (byte)0xAA);
		Throws<ArgumentException>(() => ParticleCodec.Write(tooShort, P0), "Particle: buffer too short, need 32 bytes, got 31");
		Assert(All(tooShort, 0, tooShort.Length, 0xAA), "short buffer untouched");
		Throws<ArgumentException>(() => ParticleCodec.Read(tooShort), "need 32 bytes");
		Throws<ArgumentException>(() => GameObjectCodec.Write(new byte[GameObjectCodec.Size - 1], GameObject.FromNone()), "GameObject: buffer too short");
		Throws<ArgumentOutOfRangeException>(() => ParticleCodec.ReadAt(particles, 2), "record 2");
		Throws<ArgumentOutOfRangeException>(() => ParticleCodec.WriteAt(particles, -1, P0), "record -1");

		// WriteAt touches only its own record.
		var three = new byte[ParticleCodec.Stride * 3];
		Array.Fill(three, (byte)0xCD);
		ParticleCodec.WriteAt(three, 1, P1);
		Assert(All(three, 0, ParticleCodec.Stride, 0xCD), "record 0 untouched");
		Assert(All(three, 2 * ParticleCodec.Stride, 3 * ParticleCodec.Stride, 0xCD), "record 2 untouched");
		Assert(ParticleCodec.ReadAt(three, 1) == P1, "record 1 round trip");

		// Array field element access by the plan's stride.
		Assert(SceneCodec.Strides.Slots == SlotCodec.Stride, "slot stride");
		var scene = new byte[SceneCodec.Size];
		Array.Fill(scene, (byte)0xCD);
		var slot = new Slot { Id = 77, Weight = 0.5f, Tag = 3 };
		SceneCodec.WriteSlotsAt(scene, 1, slot);
		int slotStart = SceneCodec.Offsets.Slots + SceneCodec.Strides.Slots;
		Assert(All(scene, 0, slotStart, 0xCD) && All(scene, slotStart + SlotCodec.Size, scene.Length, 0xCD), "only slot 1 written");
		Assert(SceneCodec.ReadSlotsAt(scene, 1) == slot, "slot round trip");
		Throws<ArgumentOutOfRangeException>(() => SceneCodec.ReadSlotsAt(scene, 2), "index 2");

		// One bitfield write keeps the other bits of its unit.
		var flags = new byte[Bits.FlagsCodec.Size];
		Array.Fill(flags, (byte)0xFF);
		Bits.FlagsCodec.WriteHigh(flags, 0);
		Assert(flags[0] == 0x07, $"high cleared, low kept (byte 0 = 0x{flags[0]:X2})");
		Assert(All(flags, 1, flags.Length, 0xFF), "other bytes kept");
		Bits.FlagsCodec.WriteLow(flags, 2);
		Assert(flags[0] == 0x02 && Bits.FlagsCodec.ReadLow(flags) == 2 && Bits.FlagsCodec.ReadHigh(flags) == 0, "low set, high kept");
		Assert(Bits.FlagsCodec.ReadMode(flags) == 3, "mode in byte 1 untouched");

		var cell = new byte[Packed.CellCodec.Size];
		Array.Fill(cell, (byte)0xFF);
		Packed.CellCodec.WriteId(cell, 0x1234);
		uint word = BinaryPrimitives.ReadUInt32LittleEndian(cell);
		Assert(word == ((0xFFFFFFFFu & ~(0xFFFFu << 5)) | (0x1234u << 5)), $"id written into bits 5..20 (word 0x{word:X8})");
		Packed.CellCodec.WriteVisible(cell, false);
		Assert(!Packed.CellCodec.ReadVisible(cell) && Packed.CellCodec.ReadLayer(cell) == 15 && Packed.CellCodec.ReadId(cell) == 0x1234, "visible cleared, layer and id kept");
	}
}
