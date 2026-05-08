export function getPropsRaw(node) {
    const props = [];
    // In ArkType 2.2, properties are children with kind 'required' or 'optional'
    function walk(n) {
        if (n.kind === "required" || n.kind === "optional") {
            const key = n.key;
            if (typeof key === "string") {
                props.push({
                    ...n,
                    key,
                    value: n.value || n,
                });
            }
            return;
        }
        // Don't descend into other complex structures that aren't intersections/objects
        if (["sequence", "union", "domain"].includes(n.kind))
            return;
        (n.children || []).forEach(walk);
    }
    walk(node);
    return props;
}
export function getProps(node) {
    return getPropsRaw(node);
}
export function findNode(node, kind) {
    if (node.kind === kind)
        return node;
    if (["required", "optional", "union"].includes(node.kind))
        return undefined;
    for (const child of node.children || []) {
        const found = findNode(child, kind);
        if (found)
            return found;
    }
    return undefined;
}
export function getRule(node, kind) {
    if (node.kind === kind && "rule" in node)
        return node.rule;
    const ruleNode = findNode(node, kind);
    return ruleNode && "rule" in ruleNode ? ruleNode.rule : undefined;
}
