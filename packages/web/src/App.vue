<template>
  <div class="min-h-screen flex flex-col">
    <!-- Navbar -->
    <header class="border-b border-gray-200 dark:border-gray-800 bg-white/50 dark:bg-[#0a0a0a]/50 backdrop-blur-sm sticky top-0 z-10">
      <div class="container mx-auto px-4 h-16 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <!-- Logo Placeholder (wymień na swoje img logo-text.svg) -->
          <div class="flex items-center justify-center bg-brand-accent text-white font-bold w-8 h-8 rounded shrink-0 shadow-sm">
            SP
          </div>
          <h1 class="text-xl font-black tracking-tight leading-none">
            schema-pop <span class="font-normal opacity-50">- online</span>
          </h1>
        </div>
        
        <div class="flex items-center gap-2 bg-gray-100 dark:bg-gray-800/50 p-1 rounded-lg">
          <button 
            v-for="m in modes" 
            :key="m.value" 
            @click="activeMode = m.value" 
            :class="['px-4 py-1.5 text-sm font-medium rounded-md transition-all duration-200', activeMode === m.value ? 'bg-white dark:bg-[#1a1a1a] shadow text-brand-ink dark:text-brand-paper' : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-200']"
          >
            {{ m.label }}
          </button>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1 container mx-auto px-4 py-6 flex flex-col">
      
      <!-- MODE 1: EXTRACT SCHEMA -->
      <div v-if="activeMode === 'extract'" class="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
        <!-- Left Col: Upload -->
        <div class="flex flex-col gap-4">
          <h2 class="text-lg font-semibold flex items-center gap-2">
            <svg class="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            Input files
          </h2>
          <FileUploader multiple label="Upload source files" @change="onExtractFilesSelected" />
          
          <!-- File List -->
          <div v-if="extractFiles.length > 0" class="flex flex-col gap-2 mt-2">
            <div v-for="(file, idx) in extractFiles" :key="idx" class="flex items-center justify-between p-3 bg-white dark:bg-[#111] border border-gray-200 dark:border-gray-800 rounded-lg shadow-sm">
              <div class="flex items-center gap-3 overflow-hidden">
                <svg class="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                <span class="truncate text-sm font-medium">{{ file.name }}</span>
              </div>
              <button @click="extractFiles.splice(idx, 1)" class="text-gray-400 hover:text-brand-bad transition-colors shrink-0">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Right Col: Result -->
        <div class="flex flex-col gap-4 min-h-[500px]">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold flex items-center gap-2">
              <svg class="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"></path></svg>
              Extracted schema
            </h2>
            <div class="flex gap-2">
              <select v-model="extractFormat" class="bg-white dark:bg-[#111] border border-gray-300 dark:border-gray-700 text-sm rounded-lg px-3 py-1.5 outline-none focus:border-brand-accent">
                <option v-for="fmt in extractFormats" :key="fmt.value" :value="fmt.value">{{ fmt.label }}</option>
              </select>
              <button @click="copyToClipboard(extractPreview)" class="bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                Copy
              </button>
            </div>
          </div>
          <CodeEditor v-model="extractPreview" :language="extractFormat" readOnly class="shadow-sm" />
        </div>
      </div>

      <!-- MODE 2: GENERATE MIGRATION -->
      <div v-else class="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
        <!-- Left Col: Upload -->
        <div class="flex flex-col gap-6">
          <div class="flex flex-col gap-2">
            <h2 class="text-lg font-semibold flex items-center gap-2">
              <span class="bg-brand-dusk text-white w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span>
              Source Schema
            </h2>
            <FileUploader :multiple="false" label="Upload source schema (v1)" @change="files => migrationSource = files[0]" />
            <div v-if="migrationSource" class="text-sm font-medium text-brand-good flex items-center gap-2 mt-1">
               <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
               {{ migrationSource.name }}
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <h2 class="text-lg font-semibold flex items-center gap-2">
              <span class="bg-brand-dusk text-white w-6 h-6 rounded-full flex items-center justify-center text-xs">2</span>
              Target Schema
            </h2>
            <FileUploader :multiple="false" label="Upload target schema (v2)" @change="files => migrationTarget = files[0]" />
            <div v-if="migrationTarget" class="text-sm font-medium text-brand-good flex items-center gap-2 mt-1">
               <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
               {{ migrationTarget.name }}
            </div>
          </div>
        </div>

        <!-- Right Col: Result -->
        <div class="flex flex-col gap-4 min-h-[500px]">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold flex items-center gap-2">
              <svg class="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              Migration code
            </h2>
            <div class="flex gap-2">
              <select v-model="migrationFormat" class="bg-white dark:bg-[#111] border border-gray-300 dark:border-gray-700 text-sm rounded-lg px-3 py-1.5 outline-none focus:border-brand-accent">
                <option v-for="fmt in migrationFormats" :key="fmt.value" :value="fmt.value">{{ fmt.label }}</option>
              </select>
              <button @click="copyToClipboard(migrationPreview)" class="bg-brand-accent hover:bg-rose-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-sm">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                Copy
              </button>
            </div>
          </div>
          <CodeEditor v-model="migrationPreview" :language="migrationFormat" readOnly class="shadow-sm" />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import FileUploader from './components/FileUploader.vue';
import CodeEditor from './components/CodeEditor.vue';
import {
  parseSource, emitArktypeScope,
  walkRustFile, walkCFile, walkCppFile, walkTsFile, walkPhpFile,
  walkJavaFile, walkPythonFile, walkGoFile, walkCSharpFile, walkKotlinFile,
  walkObjcFile, walkSwiftFile, walkDartFile, walkScalaFile, walkElixirFile,
  type Lang,
} from "@schema-pop/treesitter-importer";

const activeMode = ref('extract');
const modes = [
  { label: 'Extract schema', value: 'extract' },
  { label: 'Generate migration', value: 'generate' }
];

const extractFormats = [
  { label: 'TypeScript', value: 'ts' }, { label: 'C', value: 'c' }, { label: 'C++', value: 'cpp' }, 
  { label: 'Go', value: 'go' }, { label: 'Rust', value: 'rust' }, { label: 'Zig', value: 'zig' },
  { label: 'Markdown', value: 'md' }, { label: 'Random', value: 'random' }, { label: 'TS Codec', value: 'tsCodec' }, 
  { label: 'Brainfuck', value: 'brainfuck' }, { label: 'GLSL', value: 'glsl' }, { label: 'HTML', value: 'html' },
  { label: 'JSON Schema', value: 'jsonSchema' }, { label: 'Mermaid', value: 'mermaid' },
  { label: 'Nuxt UI', value: 'nuxtUi' }, { label: 'OpenAPI', value: 'openapi' },
  { label: 'SVG', value: 'svg' }, { label: 'WGSL', value: 'wgsl' }
];

const migrationFormats = [
  { label: 'Rust', value: 'rust' }, { label: 'C', value: 'c' }, { label: 'C++', value: 'cpp' }, 
  { label: 'Go', value: 'go' }, { label: 'TypeScript', value: 'ts' }, { label: 'Zig', value: 'zig' }
];

// State - Mode 1
const extractFiles = ref<File[]>([]);
const extractFormat = ref('ts');
const extractPreview = ref('// Upload files to automatically extract and preview their schemas.\n');

const onExtractFilesSelected = async (files: File[]) => {
  extractFiles.value.push(...files);
  
  if (files.length > 0) {
    try {
      const file = files[files.length - 1];
      const sourceCode = await file.text();
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      
      const extToLang: Record<string, string> = {
        rs: "rust", c: "c", h: "c", cpp: "cpp", hpp: "cpp", cc: "cpp", cxx: "cpp", 
        ts: "typescript", php: "php", java: "java", py: "python", go: "go", 
        cs: "c_sharp", kt: "kotlin", m: "objc", swift: "swift", dart: "dart", 
        scala: "scala", ex: "elixir", exs: "elixir"
      };
      
      const lang = (extToLang[ext] || "typescript") as Lang;
      extractPreview.value = `// Loading tree-sitter parser for ${lang}...\n`;

      const tree = await parseSource(lang, sourceCode);
      const walkers: Record<string, (tree: any, file: string) => any> = {
        rust: walkRustFile, c: walkCFile, cpp: walkCppFile, typescript: walkTsFile,
        php: walkPhpFile, java: walkJavaFile, python: walkPythonFile, go: walkGoFile,
        c_sharp: walkCSharpFile, kotlin: walkKotlinFile, objc: walkObjcFile,
        swift: walkSwiftFile, dart: walkDartFile, scala: walkScalaFile, elixir: walkElixirFile,
      };
      const walk = walkers[lang] ?? walkTsFile;
      const ir = walk(tree, file.name);
      extractPreview.value = emitArktypeScope(ir);
    } catch (err) {
      console.error("Parse error:", err);
      extractPreview.value = `// Error parsing file\n${String(err)}`;
    }
  }
};

// State - Mode 2
const migrationSource = ref<File | null>(null);
const migrationTarget = ref<File | null>(null);
const migrationFormat = ref('rust');
const migrationPreview = ref('// Upload source and target schemas above to generate binary migration scripts.\n');

const copyToClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    console.error('Failed to copy text', err);
  }
};
</script>
