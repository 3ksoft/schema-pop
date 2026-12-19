// Round-trip driver for csharp-codec.test.ts. The test writes PopCodec bytes to
// `<id>.pop.bin`; for every record this decodes them with the generated codec,
// dumps the values as JSON (`<id>.cs.json`) and encodes them again into a
// buffer pre-filled with 0xCD (`<id>.cs.bin`). Equal bytes then prove that the
// C# writer produces PopCodec's layout, padding zeroed included.
using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

public delegate T ReadAtFn<T>(ReadOnlySpan<byte> buffer, int index);
public delegate void WriteAtFn<T>(Span<byte> buffer, int index, in T value);

public static class Harness
{
	public static readonly JsonSerializerOptions Json = new()
	{
		IncludeFields = true,
		Converters = { new JsonStringEnumConverter() },
	};

	public static void RoundTrip<T>(string dir, string id, int stride, ReadAtFn<T> read, WriteAtFn<T> write)
	{
		var input = File.ReadAllBytes(Path.Combine(dir, id + ".pop.bin"));
		if (input.Length % stride != 0)
			throw new InvalidDataException($"{id}: {input.Length} bytes is not a multiple of stride {stride}");
		var output = new byte[input.Length];
		Array.Fill(output, (byte)0xCD);
		var values = new List<T>();
		for (int i = 0; i < input.Length / stride; i++)
		{
			var v = read(input, i);
			values.Add(v);
			write(output, i, v);
		}
		File.WriteAllBytes(Path.Combine(dir, id + ".cs.bin"), output);
		File.WriteAllText(Path.Combine(dir, id + ".cs.json"), JsonSerializer.Serialize(values, Json));
	}

	public static int Main(string[] args)
	{
		var dir = args[0];
		Cases.Run(dir);
		Checks.Run(dir);
		Console.WriteLine("ok");
		return 0;
	}
}
