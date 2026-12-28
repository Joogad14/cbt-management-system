
"use client";

import { useEffect, useRef } from "react";
import DOMPurify from "isomorphic-dompurify";
import renderMathInElement from "katex/contrib/auto-render";
import "katex/dist/katex.min.css";

// Recognises common mathematical expressions typed without delimiters.
function prepareUnwrappedMath(element) {
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT
  );

  const textNodes = [];

  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement;

    if (!parent) continue;

    // Do not modify text inside code or other excluded elements.
    if (
      parent.closest(
        "script, noscript, style, textarea, pre, code, .katex"
      )
    ) {
      continue;
    }

    textNodes.push(node);
  }

  textNodes.forEach((node) => {
    const text = node.nodeValue;

    if (!text || !text.trim()) return;

    const mathPattern =
      /\\(?:sqrt|frac|dfrac|tfrac|sum|prod|int|lim|log|ln|sin|cos|tan|alpha|beta|theta|pi|pm|times|div|cdot|neq|leq|geq|approx|infty|rightarrow|left|right)\b|[A-Za-z][A-Za-z0-9]*\s*=|[A-Za-z0-9]+\s*[_^]\s*\{/;

    const match = mathPattern.exec(text);

    if (!match) return;

    const start = match.index;
    const before = text.slice(0, start);
    let expression = text.slice(start);

    // Do not automatically convert an expression that is already
    // enclosed in an explicit LaTeX delimiter.
    if (
      before.endsWith("$") ||
      before.endsWith("\\(") ||
      before.endsWith("\\[")
    ) {
      return;
    }

    // Remove trailing sentence punctuation from the expression.
    const punctuationMatch = expression.match(/[.!?,;:]\s*$/);

    let trailing = "";

    if (punctuationMatch) {
      trailing = punctuationMatch[0];
      expression = expression.slice(0, -trailing.length);
    }

    expression = expression.trim();

    if (!expression) return;

    // Only convert expressions that contain a recognisable
    // mathematical command, equation, or subscript/superscript.
    const hasMathSyntax =
      /\\[A-Za-z]+|[=^_{}]|\\[+\-*/]/.test(expression);

    if (!hasMathSyntax) return;

    const replacement = document.createDocumentFragment();

    if (before) {
      replacement.appendChild(document.createTextNode(before));
    }

    replacement.appendChild(
      document.createTextNode(`\\(${expression}\\)`)
    );

    if (trailing) {
      replacement.appendChild(
        document.createTextNode(trailing)
      );
    }

    node.parentNode.replaceChild(replacement, node);
  });
}

export default function UniversalContentRenderer({
  content,
  className = "",
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const element = containerRef.current;

    if (!element) return;

    if (
      content === null ||
      content === undefined ||
      content === ""
    ) {
      element.innerHTML = "";
      return;
    }

    const safeHTML = DOMPurify.sanitize(String(content));

    element.innerHTML = safeHTML;

    try {
      // First recognise common mathematical expressions
      // that were entered without explicit delimiters.
      prepareUnwrappedMath(element);

      // Then render both explicit and automatically detected math.
      renderMathInElement(element, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "\\(", right: "\\)", display: false },
          { left: "$", right: "$", display: false },
        ],

        throwOnError: false,
        strict: "ignore",
        trust: false,

        ignoredTags: [
          "script",
          "noscript",
          "style",
          "textarea",
          "pre",
          "code",
        ],
      });
    } catch (error) {
      console.error("Mathematical rendering error:", error);
    }
  }, [content]);

  return (
    <div
      ref={containerRef}
      className={className}
    />
  );
}
