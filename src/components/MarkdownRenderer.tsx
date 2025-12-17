import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy, ExternalLink } from 'lucide-react';
import 'katex/dist/katex.min.css';

interface MarkdownRendererProps {
    content: string;
    className?: string;
}

// Code block with copy button and line numbers
function CodeBlock({ language, children }: { language: string; children: string }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        await navigator.clipboard.writeText(children);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="relative group my-4">
            {/* Language Badge & Copy Button */}
            <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-2 bg-[#1e1e1e] border-b border-white/10 rounded-t-lg">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                    {language || 'code'}
                </span>
                <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-colors"
                >
                    {copied ? (
                        <>
                            <Check className="w-3.5 h-3.5 text-green-400" />
                            <span className="text-green-400">Copied!</span>
                        </>
                    ) : (
                        <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                        </>
                    )}
                </button>
            </div>

            {/* Code with Line Numbers */}
            <div className="rounded-lg overflow-hidden border border-white/10">
                <SyntaxHighlighter
                    style={vscDarkPlus}
                    language={language || 'text'}
                    PreTag="div"
                    showLineNumbers={true}
                    lineNumberStyle={{
                        minWidth: '2.5em',
                        paddingRight: '1em',
                        textAlign: 'right',
                        color: '#4a5568',
                        borderRight: '1px solid rgba(255,255,255,0.1)',
                        marginRight: '1em',
                        userSelect: 'none',
                    }}
                    customStyle={{
                        margin: 0,
                        padding: '3rem 1rem 1rem 0',
                        background: '#1a1a1a',
                        fontSize: '13px',
                        lineHeight: '1.6',
                    }}
                    codeTagProps={{
                        style: {
                            fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
                        }
                    }}
                >
                    {children}
                </SyntaxHighlighter>
            </div>
        </div>
    );
}

// Inline code styling
function InlineCode({ children }: { children: React.ReactNode }) {
    return (
        <code className="bg-white/10 text-indigo-300 px-1.5 py-0.5 rounded text-sm font-mono">
            {children}
        </code>
    );
}

// Custom link that opens in new tab with icon
function CustomLink({ href, children }: { href?: string; children: React.ReactNode }) {
    const isExternal = href?.startsWith('http');

    return (
        <a
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2 decoration-indigo-400/30 hover:decoration-indigo-300 transition-colors inline-flex items-center gap-1"
        >
            {children}
            {isExternal && <ExternalLink className="w-3 h-3 inline" />}
        </a>
    );
}

// Main Markdown Renderer Component
export default function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
    return (
        <div className={`prose prose-invert prose-sm max-w-none ${className}`}>
            <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={{
                    // Code blocks
                    code({ inline, className, children }: any) {
                        const match = /language-(\w+)/.exec(className || '');
                        const codeString = String(children).replace(/\n$/, '');

                        if (!inline && match) {
                            return <CodeBlock language={match[1]}>{codeString}</CodeBlock>;
                        }

                        return <InlineCode>{children}</InlineCode>;
                    },

                    // Links
                    a({ href, children }: any) {
                        return <CustomLink href={href}>{children}</CustomLink>;
                    },

                    // Tables
                    table({ children }: any) {
                        return (
                            <div className="overflow-x-auto my-4 rounded-lg border border-white/10">
                                <table className="min-w-full divide-y divide-white/10">
                                    {children}
                                </table>
                            </div>
                        );
                    },
                    thead({ children }: any) {
                        return <thead className="bg-white/5">{children}</thead>;
                    },
                    th({ children }: any) {
                        return (
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                {children}
                            </th>
                        );
                    },
                    td({ children }: any) {
                        return (
                            <td className="px-4 py-2 text-sm text-slate-300 border-t border-white/5">
                                {children}
                            </td>
                        );
                    },

                    // Blockquotes
                    blockquote({ children }: any) {
                        return (
                            <blockquote className="border-l-4 border-indigo-500/50 pl-4 py-1 my-4 italic text-slate-400 bg-white/[0.02] rounded-r-lg">
                                {children}
                            </blockquote>
                        );
                    },

                    // Headings
                    h1({ children }: any) {
                        return <h1 className="text-2xl font-bold text-white mt-6 mb-3 pb-2 border-b border-white/10">{children}</h1>;
                    },
                    h2({ children }: any) {
                        return <h2 className="text-xl font-bold text-white mt-5 mb-2">{children}</h2>;
                    },
                    h3({ children }: any) {
                        return <h3 className="text-lg font-semibold text-white mt-4 mb-2">{children}</h3>;
                    },

                    // Lists
                    ul({ children }: any) {
                        return <ul className="list-disc list-inside space-y-1 my-3 text-slate-300">{children}</ul>;
                    },
                    ol({ children }: any) {
                        return <ol className="list-decimal list-inside space-y-1 my-3 text-slate-300">{children}</ol>;
                    },
                    li({ children }: any) {
                        return <li className="text-slate-300">{children}</li>;
                    },

                    // Paragraphs
                    p({ children }: any) {
                        return <p className="my-2 leading-relaxed text-slate-200">{children}</p>;
                    },

                    // Horizontal rule
                    hr() {
                        return <hr className="my-6 border-white/10" />;
                    },

                    // Images
                    img({ src, alt }: any) {
                        return (
                            <img
                                src={src}
                                alt={alt}
                                className="rounded-lg border border-white/10 max-w-full my-4"
                            />
                        );
                    },

                    // Strong/Bold
                    strong({ children }: any) {
                        return <strong className="font-semibold text-white">{children}</strong>;
                    },

                    // Emphasis/Italic
                    em({ children }: any) {
                        return <em className="italic text-slate-300">{children}</em>;
                    },
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
}
