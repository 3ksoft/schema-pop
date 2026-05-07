import {scope} from "arktype"

export const $logic = scope({
  ScalarType: "'u8' | 'u16' | 'u32' | 'u64' | 'i8' | 'i16' | 'i32' | 'i64' | 'f32' | 'f64' | 'bool'",

  ReadField: {
    kind: "'ReadField'",
    path: "string[]",
  },

  Literal: {
    kind: "'Literal'",
    value: "string | number | boolean",
    type: "ScalarType",
  },

  UnaryOp: {
    kind: "'UnaryOp'",
    operator: "'!' | '-' | '~'",
  },

  BinaryOp: {
    kind: "'BinaryOp'",
    operator: "'+' | '-' | '*' | '/' | '%' | '==' | '!=' | '>' | '<' | '>=' | '<=' | '&&' | '||' | '&' | '|' | '^' | '<<' | '>>'",
  },

  Cast: {
    kind: "'Cast'",
    targetType: "ScalarType",
  },

  BuiltInCall: {
    kind: "'BuiltInCall'",
    func: "'abs' | 'min' | 'max' | 'clamp' | 'floor' | 'ceil' | 'round' | 'sqrt'",
    arity: "number",
  },

  Token: "ReadField | Literal | UnaryOp | BinaryOp | Cast | BuiltInCall",

  Expression: "Token[]",

  FieldAssignment: {
    kind: "'FieldAssignment'",
    targetField: "string",
    value: "Expression",
  },

  MappingProgram: {
    kind: "'MappingProgram'",
    "sourceNamespace?": "string",
    "targetNamespace?": "string",
    assignments: "FieldAssignment[]",
  },
});

// function validateExpression(expr: Expression): boolean {
//   let stack = 0;
//   for (const token of expr) {
//     switch (token.kind) {
//       case "ReadField":
//       case "Literal":
//         stack++;
//         break;
//       case "UnaryOp":
//       case "Cast":
//         if (stack < 1) return false;
//         // stack się nie zmienia: zdejmujesz 1, pushujesz 1
//         break;
//       case "BinaryOp":
//         if (stack < 2) return false;
//         stack--; // zdejmujesz 2, pushujesz 1 → -1
//         break;
//       case "BuiltInCall":
//         if (stack < token.arity) return false;
//         stack -= token.arity - 1; // zdejmujesz N, pushujesz 1
//         break;
//     }
//   }
//   return stack === 1; // dokładnie jeden wynik na stosie
// }