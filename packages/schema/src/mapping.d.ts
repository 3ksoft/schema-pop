export declare const $logic: import("arktype").Scope<{
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>;
export declare const ScalarType: import("arktype/internal/variants/string.ts").StringType<"bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64", {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, ReadField: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "ReadField";
    path: string[];
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, Literal: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "Literal";
    value: string | number | bigint | boolean;
    type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, UnaryOp: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "UnaryOp";
    operator: "-" | "!" | "~";
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, BinaryOp: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "BinaryOp";
    operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, Convert: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "Convert";
    target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    strategy: "clamp" | "wrap" | "strict" | "lossy";
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, BuiltInCall: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "BuiltInCall";
    func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
    arity: number;
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, Token: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "ReadField";
    path: string[];
} | {
    kind: "Literal";
    value: string | number | bigint | boolean;
    type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
} | {
    kind: "UnaryOp";
    operator: "-" | "!" | "~";
} | {
    kind: "BinaryOp";
    operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
} | {
    kind: "Convert";
    target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    strategy: "clamp" | "wrap" | "strict" | "lossy";
} | {
    kind: "BuiltInCall";
    func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
    arity: number;
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, Expression: import("arktype/internal/variants/array.ts").ArrayType<({
    kind: "ReadField";
    path: string[];
} | {
    kind: "Literal";
    value: string | number | bigint | boolean;
    type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
} | {
    kind: "UnaryOp";
    operator: "-" | "!" | "~";
} | {
    kind: "BinaryOp";
    operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
} | {
    kind: "Convert";
    target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    strategy: "clamp" | "wrap" | "strict" | "lossy";
} | {
    kind: "BuiltInCall";
    func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
    arity: number;
})[], {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, FieldAssignment: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "FieldAssignment";
    targetField: string;
    value: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>, MappingProgram: import("arktype/internal/variants/object.ts").ObjectType<{
    kind: "MappingProgram";
    assignments: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    }[];
    sourceNamespace?: string;
    targetNamespace?: string;
}, {
    ScalarType: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    ReadField: {
        kind: "ReadField";
        path: string[];
    };
    Literal: {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    };
    UnaryOp: {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    };
    BinaryOp: {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    };
    Convert: {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    };
    BuiltInCall: {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Token: {
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    };
    Expression: ({
        kind: "ReadField";
        path: string[];
    } | {
        kind: "Literal";
        value: string | number | bigint | boolean;
        type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
    } | {
        kind: "UnaryOp";
        operator: "-" | "!" | "~";
    } | {
        kind: "BinaryOp";
        operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
    } | {
        kind: "Convert";
        target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        strategy: "clamp" | "wrap" | "strict" | "lossy";
    } | {
        kind: "BuiltInCall";
        func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
        arity: number;
    })[];
    FieldAssignment: {
        kind: "FieldAssignment";
        targetField: string;
        value: ({
            kind: "ReadField";
            path: string[];
        } | {
            kind: "Literal";
            value: string | number | bigint | boolean;
            type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
        } | {
            kind: "UnaryOp";
            operator: "-" | "!" | "~";
        } | {
            kind: "BinaryOp";
            operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
        } | {
            kind: "Convert";
            target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            strategy: "clamp" | "wrap" | "strict" | "lossy";
        } | {
            kind: "BuiltInCall";
            func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
            arity: number;
        })[];
    };
    MappingProgram: {
        kind: "MappingProgram";
        assignments: {
            kind: "FieldAssignment";
            targetField: string;
            value: ({
                kind: "ReadField";
                path: string[];
            } | {
                kind: "Literal";
                value: string | number | bigint | boolean;
                type: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
            } | {
                kind: "UnaryOp";
                operator: "-" | "!" | "~";
            } | {
                kind: "BinaryOp";
                operator: "&" | "|" | ">" | ">=" | "<" | "<=" | "==" | "%" | "/" | "-" | "^" | "+" | "*" | "!=" | "&&" | "||" | "<<" | ">>";
            } | {
                kind: "Convert";
                target: "bool" | "u8" | "i8" | "u16" | "i16" | "u32" | "i32" | "i64" | "u64" | "i128" | "u128" | "f32" | "f64";
                strategy: "clamp" | "wrap" | "strict" | "lossy";
            } | {
                kind: "BuiltInCall";
                func: "max" | "min" | "clamp" | "abs" | "floor" | "ceil" | "round" | "sqrt" | "saturate";
                arity: number;
            })[];
        }[];
        sourceNamespace?: string;
        targetNamespace?: string;
    };
}>;
export type ScalarType = typeof ScalarType.infer;
export type ReadField = typeof ReadField.infer;
export type Literal = typeof Literal.infer;
export type UnaryOp = typeof UnaryOp.infer;
export type BinaryOp = typeof BinaryOp.infer;
export type Convert = typeof Convert.infer;
export type BuiltInCall = typeof BuiltInCall.infer;
export type Token = typeof Token.infer;
export type Expression = typeof Expression.infer;
export type FieldAssignment = typeof FieldAssignment.infer;
export type MappingProgram = typeof MappingProgram.infer;
//# sourceMappingURL=mapping.d.ts.map