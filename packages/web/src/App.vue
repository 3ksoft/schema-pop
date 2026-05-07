<template>
  <div class="min-h-screen flex flex-col">
    <!-- Navbar -->
    <header
      class="border-b border-gray-200 dark:border-gray-800 bg-white/50 dark:bg-[#0a0a0a]/50 backdrop-blur-sm sticky top-0 z-10">
      <div class="container mx-auto px-4 h-16 flex items-center justify-between">
        <div class="flex items-center">
          <img :src="baseUrl + 'logo.svg'" alt="schema-pop" style="height: 15rem;" />
        </div>
        <a href="https://github.com/3ksoft/schema-pop" target="_blank" rel="noopener noreferrer"
          class="text-gray-500 hover:text-gray-900 dark:hover:text-gray-200 transition-colors">
          <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path
              d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
          </svg>
        </a>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1 container mx-auto px-4 py-6 flex flex-col">
      <div class="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">

        <!-- Left Col: Upload -->
        <div class="flex flex-col gap-4">
          <h2 class="text-lg font-semibold flex items-center gap-2">
            <svg class="w-5 h-5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z">
              </path>
            </svg>
            Input files
          </h2>
          <Langs :active-extensions="activeExtensions" />
          <FileUploader multiple label="Upload source files" @change="onExtractFilesSelected" />

          <div v-if="extractFiles.length > 0" class="flex flex-col gap-2 mt-2">
            <div v-for="(file, idx) in extractFiles" :key="idx" @click="selectExtractFile(file)"
              :class="['flex items-center justify-between p-3 border rounded-lg shadow-sm cursor-pointer transition-colors',
                selectedExtractFile === file ? 'bg-brand-accent/10 border-brand-accent dark:bg-brand-accent/20' : 'bg-white dark:bg-[#111] border-gray-200 dark:border-gray-800 hover:border-brand-accent/50']">
              <div class="flex items-center gap-3 overflow-hidden">
                <svg :class="['w-5 h-5 shrink-0', selectedExtractFile === file ? 'text-brand-accent' : 'text-gray-400']"
                  fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z">
                  </path>
                </svg>
                <span
                  :class="['truncate text-sm font-medium', selectedExtractFile === file ? 'text-brand-accent' : '']">{{
                    file.name }}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0 ml-1">
                <template v-if="fileStats.get(file)">
                  <span class="flex items-center gap-0.5 text-[10px] font-semibold text-blue-500"
                    title="Types detected">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                    {{ fileStats.get(file)!.typesCount }}
                  </span>
                  <span v-if="fileStats.get(file)!.warnings.length > 0"
                    class="flex items-center gap-0.5 text-[10px] font-semibold text-yellow-500" title="Warnings">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    {{ fileStats.get(file)!.warnings.length }}
                  </span>
                  <span v-if="fileStats.get(file)!.errors.length > 0"
                    class="flex items-center gap-0.5 text-[10px] font-semibold text-red-500" title="Errors">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {{ fileStats.get(file)!.errors.length }}
                  </span>
                </template>
                <button @click.stop="removeExtractFile(idx)"
                  class="text-gray-400 hover:text-brand-bad transition-colors">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12">
                    </path>
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Col: 4 tabs -->
        <div class="flex flex-col gap-4 min-h-[500px]">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-0.5 bg-gray-100 dark:bg-gray-800/50 p-0.5 rounded-lg">
              <button v-for="tab in tabs" :key="tab.value" @click="rightTab = tab.value"
                :class="['flex items-center gap-1 px-3 py-1.5 text-sm font-medium rounded-md transition-colors',
                  rightTab === tab.value ? 'bg-white dark:bg-[#1a1a1a] shadow text-brand-ink dark:text-brand-paper' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300']">
                {{ tab.label }}
                <span v-if="tab.value === 'diagnostics' && issuesCount > 0"
                  :class="['text-[10px] font-bold px-1 rounded-full leading-4', selectedFileStats?.errors.length ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-600']">
                  {{ issuesCount }}
                </span>
              </button>
            </div>
            <TargetSelector v-if="rightTab === 'target'" v-model="targetFormat" />
          </div>
          <div v-if="rightTab === 'diagnostics'"
            class="flex-1 flex flex-col gap-2 overflow-y-auto max-h-[95vh] min-h-75">
            <div v-if="!selectedFileStats || issuesCount === 0"
              class="flex-1 flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#111]">
              <div class="text-center px-6">
                <svg class="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor"
                  viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p class="text-sm text-gray-400 dark:text-gray-500">No issues detected</p>
              </div>
            </div>
            <template v-else>
              <div v-for="(msg, i) in selectedFileStats.errors" :key="'e' + i"
                class="flex items-start gap-2.5 p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm">
                <svg class="w-4 h-4 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span class="text-red-700 dark:text-red-300 font-mono text-xs leading-relaxed">{{ msg }}</span>
              </div>
              <div v-for="(msg, i) in selectedFileStats.warnings" :key="'w' + i"
                class="flex items-start gap-2.5 p-3 rounded-lg border border-yellow-200 dark:border-yellow-900 bg-yellow-50 dark:bg-yellow-950/30 text-sm">
                <svg class="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" fill="none" stroke="currentColor"
                  viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span class="text-yellow-700 dark:text-yellow-300 font-mono text-xs leading-relaxed">{{ msg }}</span>
              </div>
            </template>
          </div>
          <div v-else-if="hasNoTypes"
            class="flex-1 flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#111] min-h-75">
            <div class="text-center px-6">
              <svg class="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor"
                viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p class="text-sm text-gray-400 dark:text-gray-500">schema-pop couldn't detect any types in this file</p>
            </div>
          </div>
          <CodeEditor v-else :model-value="activeContent" :language="editorLanguage" readOnly class="shadow-sm" />
        </div>

      </div>
    </main>

    <footer
      class="border-t border-gray-200 dark:border-gray-800 py-3 text-center text-xs text-gray-400 dark:text-gray-600">
      License: MIT &nbsp;·&nbsp; &copy; 2026 Karol Rybak
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import CodeEditor from './components/CodeEditor.vue';
import FileUploader from './components/FileUploader.vue';
import TargetSelector from './components/TargetSelector.vue';
import Langs from './components/Langs.vue';
import { analyze, convert } from './converter';

const baseUrl = import.meta.env.BASE_URL;

const tabs = [
  { label: 'Source', value: 'source' },
  { label: 'Importer', value: 'importer' },
  { label: 'Analyzer', value: 'analyzer' },
  { label: 'Target', value: 'target' },
  { label: 'Issues', value: 'diagnostics' },
] as const;

type Tab = typeof tabs[number]['value'];

const rightTab = ref<Tab>('target');
const targetFormat = ref('ts');

const PLACEHOLDER = '// Upload a file to see results.';

const sourceText = ref(PLACEHOLDER);
const importerJson = ref(PLACEHOLDER);
const analyzerJson = ref(PLACEHOLDER);
const targetOutput = ref(PLACEHOLDER);

const activeContent = computed(() => {
  if (rightTab.value === 'source') return sourceText.value;
  if (rightTab.value === 'importer') return importerJson.value;
  if (rightTab.value === 'analyzer') return analyzerJson.value;
  return targetOutput.value;
});

const editorLanguage = computed(() => {
  if (rightTab.value === 'importer' || rightTab.value === 'analyzer') return 'json';
  if (rightTab.value === 'target') return targetFormat.value;
  return selectedExtractFile.value?.name.split('.').pop() ?? 'ts';
});

const extractFiles = ref<File[]>([]);
const selectedExtractFile = ref<File | null>(null);
const activeExtensions = computed(() =>
  [...new Set(extractFiles.value.map(f => f.name.split('.').pop() ?? '').filter(Boolean))]
);

interface FileStats { typesCount: number; errors: string[]; warnings: string[]; }
const fileStats = reactive(new Map<File, FileStats>());
const selectedFileStats = computed(() => selectedExtractFile.value ? fileStats.get(selectedExtractFile.value) ?? null : null);
const issuesCount = computed(() => (selectedFileStats.value?.errors.length ?? 0) + (selectedFileStats.value?.warnings.length ?? 0));
const hasNoTypes = computed(() =>
  selectedExtractFile.value !== null &&
  selectedFileStats.value !== null &&
  selectedFileStats.value.typesCount === 0 &&
  selectedFileStats.value.errors.length === 0 &&
  rightTab.value !== 'source' &&
  rightTab.value !== 'diagnostics'
);

const generateTarget = async (file: File) => {
  try {
    const text = await file.text();
    targetOutput.value = await convert(file.name, text, targetFormat.value);
  } catch (err) {
    targetOutput.value = `// Error\n${String(err)}`;
  }
};

const selectExtractFile = async (file: File | null) => {
  selectedExtractFile.value = file;
  if (!file) {
    sourceText.value = importerJson.value = analyzerJson.value = targetOutput.value = PLACEHOLDER;
    return;
  }

  try {
    const text = await file.text();
    sourceText.value = text;
    const result = await analyze(file.name, text);
    fileStats.set(file, { typesCount: result.typesCount, errors: result.errors, warnings: result.warnings });
    importerJson.value = JSON.stringify(result.schema, null, 2);
    if (result.error || !result.plan) {
      const msg = `// Error\n${result.error ?? 'Analysis failed'}`;
      analyzerJson.value = msg;
      targetOutput.value = msg;
    } else {
      analyzerJson.value = JSON.stringify(result.plan, null, 2);
      try {
        targetOutput.value = await convert(file.name, text, targetFormat.value);
      } catch (convErr) {
        targetOutput.value = `// Error\n${String(convErr)}`;
      }
    }
  } catch (err) {
    const msg = `// Error\n${String(err)}`;
    importerJson.value = analyzerJson.value = targetOutput.value = msg;
  }
};

watch(targetFormat, () => {
  if (selectedExtractFile.value) generateTarget(selectedExtractFile.value);
});

const onExtractFilesSelected = (files: File[]) => {
  extractFiles.value.push(...files);
  if (files.length > 0 && !selectedExtractFile.value) {
    selectExtractFile(files[files.length - 1]);
  }
};

const removeExtractFile = (idx: number) => {
  const file = extractFiles.value[idx];
  if (file) fileStats.delete(file);
  extractFiles.value.splice(idx, 1);
  if (selectedExtractFile.value === file) {
    selectExtractFile(extractFiles.value.length > 0 ? extractFiles.value[extractFiles.value.length - 1] : null);
  }
};

</script>
