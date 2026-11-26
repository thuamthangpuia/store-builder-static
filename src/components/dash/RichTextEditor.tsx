'use client';

import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import { api, errorText } from '@/lib/api';
import { isSafeHref, isSafeImageSrc, type RichTextDoc } from '@/lib/rich-text';

/*
 * Toolbar editor for formatted text (pages, the home text block, later site
 * sections). Its schema has only the node types and marks the API accepts,
 * so typing or pasting can't produce anything else: headings 2-3,
 * paragraphs, bold, italic, links, bullet and numbered lists, images,
 * dividers and line breaks.
 */

export const richTextExtensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    strike: false,
    underline: false,
    // Configured separately below.
    link: false,
  }),
  Link.configure({
    openOnClick: false,
    autolink: true,
    linkOnPaste: true,
    defaultProtocol: 'https',
    isAllowedUri: (url) => isSafeHref(url),
    shouldAutoLink: (url) => isSafeHref(url) || isSafeHref(`https://${url}`),
    HTMLAttributes: { target: null, rel: 'noopener noreferrer' },
  }),
  Image.configure({ inline: false, allowBase64: false }),
];

/** What a merchant types into the link prompt, as a link the API accepts. */
function normaliseHref(input: string): string | null {
  // A plain boolean check, so failing it doesn't narrow value to never.
  const allowed = (href: string): boolean => isSafeHref(href);
  const value = input.trim();
  if (value === '') return '';
  if (allowed(value)) return value;
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(value)) return `mailto:${value}`;
  if (/^\+?[0-9][0-9 ()\-.]{5,}$/.test(value))
    return `tel:${value.replace(/[\s]/g, '')}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(value)) {
    const withScheme = `https://${value}`;
    if (allowed(withScheme)) return withScheme;
  }
  return null;
}

type Props = {
  value: RichTextDoc | null;
  onChange: (doc: RichTextDoc) => void;
  /** Accessible name for the editing area. */
  label: string;
  minHeight?: number;
};

export function RichTextEditor({ value, onChange, label, minHeight }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The editor keeps its first callbacks, so read onChange through a ref.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: richTextExtensions,
    content: value ?? '',
    // Next renders client components on the server first; Tiptap needs the DOM.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'rte-content prose',
        'aria-label': label,
        role: 'textbox',
        'aria-multiline': 'true',
        ...(minHeight ? { style: `min-height: ${minHeight}px` } : {}),
      },
    },
    onUpdate: ({ editor }) =>
      onChangeRef.current(editor.getJSON() as RichTextDoc),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            h2: e.isActive('heading', { level: 2 }),
            h3: e.isActive('heading', { level: 3 }),
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            bulletList: e.isActive('bulletList'),
            orderedList: e.isActive('orderedList'),
            link: e.isActive('link'),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  function setLink() {
    if (!editor) return;
    setError(null);
    const current = editor.getAttributes('link').href as string | undefined;
    const input = window.prompt(
      'Link to (https://…, /pages/…, an email or a phone number). Leave empty to remove the link.',
      current ?? 'https://'
    );
    if (input === null) return;
    const href = normaliseHref(input);
    if (href === null) {
      setError(
        'That link isn’t allowed. Use a web address (https://…), a page on your store (/…), an email address or a phone number.'
      );
      return;
    }
    const chain = editor.chain().focus().extendMarkRange('link');
    if (href === '') {
      chain.unsetLink().run();
    } else if (editor.state.selection.empty && !current) {
      chain
        .insertContent({
          type: 'text',
          text: input.trim(),
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    } else {
      chain.setLink({ href }).run();
    }
  }

  async function addImage(file: File | undefined) {
    if (!editor || !file) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { url, width, height } = await api<{
        url: string;
        width?: number;
        height?: number;
      }>('/admin/uploads/images', { form: fd });
      if (!isSafeImageSrc(url)) throw new Error('Upload returned a bad URL');
      const alt =
        window.prompt('Describe the image for people who can’t see it:', '') ??
        '';
      editor
        .chain()
        .focus()
        // The size lets the store reserve the image's space (no jump).
        .setImage({ src: url, alt: alt.trim() || undefined, width, height })
        .run();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  const disabled = !editor;
  const button = (
    title: string,
    content: React.ReactNode,
    onClick: () => void,
    active?: boolean,
    off?: boolean
  ) => (
    <button
      type="button"
      className={`rte-btn${active ? ' is-active' : ''}`}
      title={title}
      aria-label={title}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled || off}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {content}
    </button>
  );

  return (
    <div className="rte">
      <div className="rte-toolbar" role="toolbar" aria-label="Formatting">
        {button(
          'Heading',
          'H2',
          () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
          state?.h2
        )}
        {button(
          'Subheading',
          'H3',
          () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
          state?.h3
        )}
        <span className="rte-sep" />
        {button(
          'Bold',
          <b>B</b>,
          () => editor?.chain().focus().toggleBold().run(),
          state?.bold
        )}
        {button(
          'Italic',
          <i>I</i>,
          () => editor?.chain().focus().toggleItalic().run(),
          state?.italic
        )}
        {button('Link', 'Link', setLink, state?.link)}
        <span className="rte-sep" />
        {button(
          'Bulleted list',
          '• List',
          () => editor?.chain().focus().toggleBulletList().run(),
          state?.bulletList
        )}
        {button(
          'Numbered list',
          '1. List',
          () => editor?.chain().focus().toggleOrderedList().run(),
          state?.orderedList
        )}
        <span className="rte-sep" />
        {button(
          'Image',
          uploading ? 'Uploading…' : 'Image',
          () => fileInput.current?.click(),
          undefined,
          uploading
        )}
        {button('Divider', '―', () =>
          editor?.chain().focus().setHorizontalRule().run()
        )}
        <span className="rte-sep" />
        {button(
          'Undo',
          '↶',
          () => editor?.chain().focus().undo().run(),
          undefined,
          !state?.canUndo
        )}
        {button(
          'Redo',
          '↷',
          () => editor?.chain().focus().redo().run(),
          undefined,
          !state?.canRedo
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          hidden
          onChange={(e) => addImage(e.target.files?.[0])}
        />
      </div>
      <EditorContent editor={editor} />
      {error && <div className="alert alert-error rte-error">{error}</div>}
    </div>
  );
}
