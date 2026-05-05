use wasm_bindgen::prelude::*;
use serde::Serialize;
use object::{Object, ObjectSection};

#[derive(Serialize)]
pub struct ElfMetadata {
    pub sections: Vec<String>,
    pub has_debug_info: bool,
}

#[wasm_bindgen]
pub fn extract_metadata(elf_buffer: &[u8]) -> Result<JsValue, JsValue> {
    // 1. Parse ELF
    let file = object::File::parse(elf_buffer)
        .map_err(|e| JsValue::from_str(&format!("Failed to parse ELF: {}", e)))?;

    let mut has_debug_info = false;
    let mut sections = Vec::new();

    // 2. Discover sections
    for section in file.sections() {
        if let Ok(name) = section.name() {
            sections.push(name.to_string());
            if name == ".debug_info" {
                has_debug_info = true;
            }
        }
    }

    // 3. (In future) Gimli DWARF logic goes here
    // let debug_info = file.section_by_name(".debug_info").unwrap();
    // ... 

    let meta = ElfMetadata {
        sections,
        has_debug_info,
    };

    serde_wasm_bindgen::to_value(&meta)
        .map_err(|e| JsValue::from_str(&format!("Serialization error: {}", e)))
}
