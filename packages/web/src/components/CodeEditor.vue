<template>
  <div ref="editorContainer" class="flex-1 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/50"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { oneDark } from '@codemirror/theme-one-dark';

const props = defineProps<{
  modelValue: string;
  readOnly?: boolean;
  language?: string;
}>();

const emit = defineEmits<{ 
  (e: 'update:modelValue', val: string): void
}>();

const editorContainer = ref<HTMLElement | null>(null);
let view: EditorView | null = null;

// Basic heuristic for syntax highlighting based on extension/format
const getExtensions = () => {
  const exts = [basicSetup, EditorState.readOnly.of(!!props.readOnly)];
  
  if (props.language === 'ts' || props.language === 'tsCodec') {
    exts.push(javascript({ typescript: true }));
  } else if (props.language === 'jsonSchema') {
    exts.push(json());
  }
  
  // Add basic dark theme if the system prefers it
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    exts.push(oneDark);
  }

  exts.push(EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      emit('update:modelValue', update.state.doc.toString());
    }
  }));
  
  return exts;
};

onMounted(() => {
  if (!editorContainer.value) return;

  const state = EditorState.create({
    doc: props.modelValue,
    extensions: getExtensions(),
  });

  view = new EditorView({
    state,
    parent: editorContainer.value,
  });
});

watch(() => props.modelValue, (newVal) => {
  if (view && newVal !== view.state.doc.toString()) {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: newVal }
    });
  }
});

watch(() => props.language, () => {
  if (view) {
    view.dispatch({
      effects: EditorState.transactionExtender.of(() => ({
        // Ideally we reconfigure extensions dynamically here. 
        // For simplicity in this iteration, we just keep the base setup.
      }))
    });
  }
});

onBeforeUnmount(() => {
  view?.destroy();
});
</script>
