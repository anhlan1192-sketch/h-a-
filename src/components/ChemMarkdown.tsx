import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { renderChemNodes } from './ChemText';

interface ChemMarkdownProps {
  content: string;
  className?: string;
}

function transformChildrenWithChem(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === 'string') {
      return renderChemNodes(child);
    }
    return child;
  });
}

export function ChemMarkdown({ content, className = '' }: ChemMarkdownProps) {
  return (
    <div className={`chem-prose text-slate-700 ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) => <p>{transformChildrenWithChem(children)}</p>,
          li: ({ children }) => <li>{transformChildrenWithChem(children)}</li>,
          strong: ({ children }) => <strong>{transformChildrenWithChem(children)}</strong>,
          em: ({ children }) => <em>{transformChildrenWithChem(children)}</em>,
          td: ({ children }) => <td>{transformChildrenWithChem(children)}</td>,
          th: ({ children }) => <th>{transformChildrenWithChem(children)}</th>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
