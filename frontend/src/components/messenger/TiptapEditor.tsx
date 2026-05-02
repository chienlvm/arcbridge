import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Italic, List, Code, Send } from 'lucide-react'

interface EditorProps {
  onSend: (content: string) => void
  disabled?: boolean
}

export function TiptapEditor({ onSend, disabled }: EditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: '',
    editorProps: {
      attributes: {
        class: 'prose prose-invert focus:outline-none min-h-[80px] max-h-[250px] overflow-y-auto px-4 py-3 text-sm text-gray-200 break-words custom-scrollbar',
      },
    },
  })

  const handleSend = () => {
    if (editor && !editor.isEmpty) {
      onSend(editor.getHTML())
      editor.commands.clearContent()
    }
  }

  if (!editor) return null

  return (
    <div className="glass-panel bg-white/[0.03] border-white/10 overflow-hidden focus-within:border-primary/40 focus-within:bg-white/[0.05] transition-all duration-300 group">
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 p-1.5 border-b border-white/5 bg-white/[0.02]">
        <button
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-1.5 rounded-lg hover:bg-white/10 transition-colors ${editor.isActive('bold') ? 'text-primary-light bg-primary/20' : 'text-gray-500'}`}
          title="Bold"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-1.5 rounded-lg hover:bg-white/10 transition-colors ${editor.isActive('italic') ? 'text-primary-light bg-primary/20' : 'text-gray-500'}`}
          title="Italic"
        >
          <Italic className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-white/10 mx-1" />
        <button
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-1.5 rounded-lg hover:bg-white/10 transition-colors ${editor.isActive('bulletList') ? 'text-primary-light bg-primary/20' : 'text-gray-500'}`}
          title="Bullet List"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={`p-1.5 rounded-lg hover:bg-white/10 transition-colors ${editor.isActive('codeBlock') ? 'text-primary-light bg-primary/20' : 'text-gray-500'}`}
          title="Code Block"
        >
          <Code className="w-4 h-4" />
        </button>
      </div>

      {/* Editor Content */}
      <div className="bg-black/10">
        <EditorContent editor={editor} />
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between p-2 pl-4 border-t border-white/5 bg-white/[0.01]">
        <div className="text-[10px] text-gray-600 font-medium tracking-wide">
          <span className="hidden sm:inline">Use Markdown or toolbar to format</span>
        </div>
        <button
          disabled={disabled || editor.isEmpty}
          onClick={handleSend}
          className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-light disabled:bg-gray-800 text-white rounded-xl transition-all shadow-lg shadow-primary/20 disabled:shadow-none active:scale-95 font-semibold text-xs"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

