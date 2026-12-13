<script setup lang="ts">
import { computed } from 'vue';
import type { EditorToolbarItem } from '@nuxt/ui';

/**
 * Markdown editor with a toolbar, and with `readonly` the only way user Markdown is displayed.
 *
 * Safe for attacker-controlled text without a sanitizer: ProseMirror builds the DOM from its schema
 * (no innerHTML), so only known nodes render and unknown HTML (`<script>`, `<iframe>`, …) stays
 * literal text. Images are off (they would load external URLs) and links are off (URLs stay text,
 * so pasted attacker URLs can't be clicked by mistake).
 */
const props = withDefaults(defineProps<{
    /** Renders without toolbar and border, not editable. */
    readonly?: boolean;
    placeholder?: string;
    /** Focuses the editor when it is mounted. */
    autofocus?: boolean;
    /** Large writing area for long text (half the screen high); also grows to fill a flex parent. */
    tall?: boolean;
}>(), { readonly: false, placeholder: undefined, autofocus: false, tall: false });

/** The Markdown text. */
const model = defineModel<string>({ default: '' });

/**
 * Formatting buttons for people who don't write Markdown. Keyboard users can also type Markdown
 * or use the editor shortcuts (Ctrl+B, Ctrl+I, …).
 */
const toolbarItems: EditorToolbarItem[][] = [
    [
        { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', 'aria-label': 'Bold', tooltip: { text: 'Bold' } },
        { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic', 'aria-label': 'Italic', tooltip: { text: 'Italic' } },
        { kind: 'mark', mark: 'strike', icon: 'i-lucide-strikethrough', 'aria-label': 'Strikethrough', tooltip: { text: 'Strikethrough' } },
        { kind: 'mark', mark: 'code', icon: 'i-lucide-code', 'aria-label': 'Inline code', tooltip: { text: 'Inline code' } }
    ],
    [
        { kind: 'heading', level: 3, icon: 'i-lucide-heading', 'aria-label': 'Heading', tooltip: { text: 'Heading' } },
        { kind: 'bulletList', icon: 'i-lucide-list', 'aria-label': 'Bullet list', tooltip: { text: 'Bullet list' } },
        { kind: 'orderedList', icon: 'i-lucide-list-ordered', 'aria-label': 'Numbered list', tooltip: { text: 'Numbered list' } },
        { kind: 'blockquote', icon: 'i-lucide-text-quote', 'aria-label': 'Quote', tooltip: { text: 'Quote' } },
        { kind: 'codeBlock', icon: 'i-lucide-square-code', 'aria-label': 'Code block', tooltip: { text: 'Code block' } }
    ],
    [
        { kind: 'undo', icon: 'i-lucide-undo-2', 'aria-label': 'Undo', tooltip: { text: 'Undo' } },
        { kind: 'redo', icon: 'i-lucide-redo-2', 'aria-label': 'Redo', tooltip: { text: 'Redo' } }
    ]
];

/**
 * Compact typography for a dense UI. Displayed text keeps a readable measure (DESIGN.md: about
 * 80 characters); while editing, the whole area is clickable.
 */
const editorUi = computed(() => ({
    content: props.tall ? 'flex flex-col' : undefined,
    base: [
        'sm:px-0 *:my-2 [&_p]:leading-6 [&_h1]:text-lg [&_h2]:text-base [&_h3]:text-base',
        props.readonly ? 'max-w-[80ch]' : 'px-3 py-2 sm:px-3',
        props.readonly ? '' : props.tall ? 'flex-1 min-h-[50vh]' : 'min-h-24'
    ]
}));

/**
 * Border for the editable editor; a tall one grows to fill a flex parent (e.g. a full-screen dialog).
 */
const rootClass = computed(() => [
    props.readonly ? '' : 'rounded-md border border-accented focus-within:border-primary',
    props.tall ? 'flex flex-1 flex-col' : ''
]);
</script>

<template>
    <UEditor
        v-slot="{ editor }"
        v-model="model"
        content-type="markdown"
        :editable="!readonly"
        :autofocus="autofocus"
        :placeholder="readonly ? undefined : placeholder"
        :image="false"
        :mention="false"
        :starter-kit="{ link: false, horizontalRule: false }"
        :ui="editorUi"
        :class="rootClass"
    >
        <UEditorToolbar
            v-if="!readonly"
            :editor="editor"
            :items="toolbarItems"
            class="sticky top-0 z-10 rounded-t-md border-b border-default bg-default px-1 py-1"
        />
    </UEditor>
</template>
