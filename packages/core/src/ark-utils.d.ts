import type { BaseNode } from "@ark/schema";
export type PropNode = BaseNode & {
    key: string;
    value: BaseNode;
};
export declare function getPropsRaw(node: BaseNode): PropNode[];
export declare function getProps(node: BaseNode): PropNode[];
export declare function findNode(node: BaseNode, kind: string): BaseNode | undefined;
export declare function getRule(node: BaseNode, kind: string): any;
//# sourceMappingURL=ark-utils.d.ts.map