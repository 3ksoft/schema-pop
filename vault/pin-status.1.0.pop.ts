/**
 * @module pin-status
 * Schema for the `pin-status` example
 */
import { binary, scope } from "@schema-pop/schema";
export const $ = scope({
	...binary,
	BasePin: {
		pin_number: "0 <= number <= 21",
	},
	InputPin: {
		"...": "BasePin",
		mode: "'input'",
		state: "u32",
	},
	OutputPin: {
		"...": "BasePin",
		mode: "'output'",
	},
	PinStatus: "InputPin | OutputPin",
	DeviceStatus: {
		pins: "PinStatus[]<=13",
	},
	SetPinMode: {
		pin: "0 <= number <= 21",
		mode: "'input' | 'output'",
	},
	SetPinState: {
		pin: "0 <= number <= 21",
		state: "u32",
	},
	WsMessage: "DeviceStatus | SetPinMode | SetPinState",
});
