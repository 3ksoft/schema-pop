import { type } from "arktype";
import { applyCommonMeta } from "./shared";
/**
 * Encode a `PopType` descriptor as an ArkType schema.
 * Uses string expressions where possible for better performance and TS compatibility.
 */
export function toArktype(def) {
    if (!def)
        return type("unknown");
    let resType;
    switch (def.type) {
        case "number": {
            let expr = "number";
            if (typeof def.min === "number" && typeof def.max === "number") {
                expr = `${def.min} <= number <= ${def.max}`;
            }
            else if (typeof def.min === "number") {
                expr = `number >= ${def.min}`;
            }
            else if (typeof def.max === "number") {
                expr = `number <= ${def.max}`;
            }
            let t = type(expr);
            if (typeof def.step === "number" && def.step > 0) {
                if (Number.isInteger(def.step)) {
                    t = t.and(type(`number % ${def.step}`));
                }
                else {
                    const step = def.step;
                    t = t.narrow((n) => (n / step) % 1 === 0);
                }
            }
            resType = t;
            break;
        }
        case "boolean": {
            resType = type("boolean");
            break;
        }
        case "enum": {
            const values = (def.options ?? []).map((o) => typeof o === "string"
                ? o
                : typeof o === "object" && o !== null && "value" in o
                    ? o.value
                    : String(o));
            resType = values.length === 0 ? type("string") : type.enumerated(...values);
            break;
        }
        case "array": {
            let t = def.item ? toArktype(def.item).array() : type("unknown[]");
            if (typeof def.minItems === "number")
                t = t.atLeastLength(def.minItems);
            if (typeof def.maxItems === "number")
                t = t.atMostLength(def.maxItems);
            resType = t;
            break;
        }
        case "object": {
            const result = {};
            if (def.fields) {
                for (const [key, field] of Object.entries(def.fields)) {
                    const f = field;
                    const k = f.required === false ? `${key}?` : key;
                    result[k] = toArktype(field);
                }
            }
            resType = type(result);
            break;
        }
        case "string": {
            let expr = "string";
            if (typeof def.minLength === "number" && typeof def.maxLength === "number") {
                expr = `${def.minLength} <= string <= ${def.maxLength}`;
            }
            else if (typeof def.minLength === "number") {
                expr = `string >= ${def.minLength}`;
            }
            else if (typeof def.maxLength === "number") {
                expr = `string <= ${def.maxLength}`;
            }
            let t = type(expr);
            if (typeof def.pattern === "string" && def.pattern.length > 0) {
                try {
                    const re = new RegExp(def.pattern);
                    t = t.narrow((s) => re.test(s));
                }
                catch { }
            }
            resType = t;
            break;
        }
        case "link": {
            resType = type("unknown").configure({
                ref: def.target ?? "",
            });
            break;
        }
        case "union": {
            const variants = (def.variants ?? []).map((v) => toArktype(v));
            if (variants.length === 0) {
                resType = type("never");
                break;
            }
            resType = variants.reduce((acc, curr) => acc.or(curr));
            break;
        }
        case "any":
        default: {
            resType = type("unknown");
            break;
        }
    }
    const meta = applyCommonMeta(def, {});
    if (Object.keys(meta).length > 0)
        resType = resType.configure(meta);
    return resType;
}
