import mammoth from "mammoth";
import JSZip from "jszip";
import { ommlToLatex } from "dwml-ts";

/* ============================================================
   LIMITS
============================================================ */

export const MAX_DOCX_SIZE = 500 * 1024;
export const MAX_IMAGE_SIZE = 500 * 1024;

/* ============================================================
   BASIC HELPERS
============================================================ */

function clean(value = "") {
  return String(value ?? "").trim();
}

function cleanRich(value = "") {
  let text = String(value ?? "");

  text = text.replace(/<br\s*\/?>/gi, " ");

  text = text.replace(
    /<span[^>]*class=["']question-equation["'][^>]*data-equation=["']([^"']*)["'][^>]*>[\s\S]*?<\/span>/gi,
    "$1"
  );

  text = text.replace(/<[^>]*>/g, " ");

  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");

  return text.replace(/\s+/g, " ").trim();
}

function escapeHtml(value = "") {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttribute(value = "") {
  return escapeHtml(value);
}

function decodeXml(value = "") {
  return String(value ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

/* ============================================================
   CLASS NORMALIZATION
============================================================ */

export function normalizeClassName(value = "") {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/* ============================================================
   QUESTION TYPE
============================================================ */

function normalizeQuestionType(value = "") {
  const type = clean(value)
    .toUpperCase()
    .replace(/\s+/g, " ");

  if (
    type === "MULTIPLE CHOICE" ||
    type === "MULTIPLE_CHOICE" ||
    type === "MULTIPLE-CHOICE"
  ) {
    return "MULTIPLE_CHOICE";
  }

  if (
    type === "TRUE/FALSE" ||
    type === "TRUE / FALSE" ||
    type === "TRUE FALSE" ||
    type === "TRUE_FALSE"
  ) {
    return "TRUE_FALSE";
  }

  if (
    type === "FILL IN THE GAP" ||
    type === "FILL-IN-THE-GAP" ||
    type === "FILL IN GAP" ||
    type === "FILL_GAP"
  ) {
    return "FILL_GAP";
  }

  if (
    type === "SHORT ANSWER" ||
    type === "SHORT_ANSWER"
  ) {
    return "SHORT_ANSWER";
  }

  if (type === "ESSAY") {
    return "ESSAY";
  }

  if (
    type === "MATCHING"
  ) {
    return "MATCHING";
  }

  if (
    type === "MULTIPLE RESPONSE" ||
    type === "MULTIPLE_RESPONSE"
  ) {
    return "MULTIPLE_RESPONSE";
  }

  return type.replace(/\s+/g, "_");
}

/* ============================================================
   DIFFICULTY
============================================================ */

function normalizeDifficulty(value = "") {
  return clean(value).toUpperCase();
}

/* ============================================================
   FIND MATCHING XML TAG
============================================================ */

function findNextTag(xml, tagNames, startIndex = 0) {
  let bestIndex = -1;
  let bestTag = null;

  for (const tagName of tagNames) {
    const index = xml.indexOf(`<${tagName}`, startIndex);

    if (index === -1) {
      continue;
    }

    if (bestIndex === -1 || index < bestIndex) {
      bestIndex = index;
      bestTag = tagName;
    }
  }

  return {
    index: bestIndex,
    tagName: bestTag,
  };
}

/* ============================================================
   EXTRACT BALANCED XML ELEMENT

   Handles elements such as:

   <m:oMath>...</m:oMath>
   <m:oMathPara>...</m:oMathPara>
============================================================ */

function extractBalancedXmlElement(xml, startIndex, tagName) {
  const openingPattern = new RegExp(
    `<${tagName}(?:\\s[^>]*)?>`,
    "i"
  );

  const openingMatch = xml.slice(startIndex).match(openingPattern);

  if (!openingMatch) {
    return null;
  }

  const openingStart = startIndex;
  const openingEnd =
    startIndex + openingMatch.index + openingMatch[0].length;

  const openToken = `<${tagName}`;
  const closeToken = `</${tagName}>`;

  let position = openingEnd;
  let depth = 1;

  while (position < xml.length) {
    const nextOpen = xml.indexOf(openToken, position);
    const nextClose = xml.indexOf(closeToken, position);

    if (nextClose === -1) {
      return null;
    }

    if (
      nextOpen !== -1 &&
      nextOpen < nextClose
    ) {
      const nextCharacter =
        xml[nextOpen + openToken.length];

      if (
        nextCharacter === ">" ||
        /\s/.test(nextCharacter || "")
      ) {
        depth += 1;
        position = nextOpen + openToken.length;
        continue;
      }
    }

    depth -= 1;

    if (depth === 0) {
      const endIndex =
        nextClose + closeToken.length;

      return {
        xml: xml.slice(openingStart, endIndex),
        start: openingStart,
        end: endIndex,
      };
    }

    position = nextClose + closeToken.length;
  }

  return null;
}

/* ============================================================
   CONVERT OMML EQUATION TO HTML

   The LaTeX is stored inside data-equation.

   The Question Bank renderer later converts it visually.
============================================================ */

/* ============================================================
   CONVERT OMML EQUATION TO HTML

   Word equations are converted:

   OMML
      ↓
   dwml-ts
      ↓
   LaTeX
      ↓
   MathLive renderer

   This preserves:
   - Integrals
   - Summation
   - Product
   - Fractions
   - Square roots
   - nth roots
   - Subscripts
   - Superscripts
   - Limits
   - Matrices
   - Trigonometric functions
   - Logarithms
   - Greek symbols
   - Accents
   - Bars
   - Delimiters
   - Equation arrays
   - Brackets
   - Binomials
   - etc.
============================================================ */

function normalizeEquationLatex(value = "") {
  let latex = String(value ?? "").trim();

  if (!latex) {
    return "";
  }

  /*
   * Decode XML entities that may have survived
   * the OMML conversion.
   */
  latex = latex
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");

  /*
   * Normalize Windows/Word whitespace.
   */
  latex = latex
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u00A0/g, " ");

  /*
   * Remove accidental surrounding math delimiters.
   * MathLive does not need them when using
   * convertLatexToMarkup().
   */
  latex = latex
    .replace(/^\\\(([\s\S]*)\\\)$/i, "$1")
    .replace(/^\\\[([\s\S]*)\\\]$/i, "$1")
    .replace(/^\$\$([\s\S]*)\$\$$/i, "$1")
    .replace(/^\$([\s\S]*)\$$/i, "$1");

  /*
   * Normalize some common Word-generated LaTeX
   * variations.
   */
  latex = latex
    .replace(/\\dfrac\b/g, "\\frac")
    .replace(/\\tfrac\b/g, "\\frac")
    .replace(/\\dbinom\b/g, "\\binom")
    .replace(/\\tbinom\b/g, "\\binom");

  /*
   * Fix a few spacing commands that can occasionally
   * arrive malformed from converted Word equations.
   */
  latex = latex
    .replace(/\\thinspace\b/g, "\\,")
    .replace(/\\medspace\b/g, "\\:")
    .replace(/\\thickspace\b/g, "\\;");
  
  /*
   * Clean unnecessary whitespace around braces.
   */
  latex = latex
    .replace(/\{\s+/g, "{")
    .replace(/\s+\}/g, "}");

  /*
   * Ensure common large operators have proper
   * display-style behavior.

   * IMPORTANT:
   * We do not replace the actual operators.
   * We simply make the entire equation display
   * correctly in MathLive.
   */
  if (
    /\\(?:int|iint|iiint|oint|sum|prod|coprod|bigcup|bigcap|bigsqcup|bigvee|bigwedge)\b/.test(
      latex
    )
  ) {
    latex = `\\displaystyle ${latex}`;
  }

  return latex.trim();
}


function convertOmmlToEquationHtml(ommlXml) {
  try {
    /*
     * dwml-ts supports the major OMML math structures,
     * including m:nary for:
     *
     *   \int
     *   \sum
     *   \prod
     *   \bigcup
     *   \bigcap
     *
     * and many others.
     */
    const latex = normalizeEquationLatex(
      ommlToLatex(ommlXml, {
        onUnsupported: (localName) => {
          console.warn(
            `Word equation contains unsupported OMML element: ${localName}`
          );
        },
      })
    );

    if (!latex) {
      return "";
    }

    /*
     * IMPORTANT:
     * Keep the raw LaTeX inside data-equation.
     *
     * The frontend QuestionImportPage will later
     * pass this to MathLive.
     */
    return `<span class="question-equation" data-equation="${escapeAttribute(
      latex
    )}">${escapeHtml(latex)}</span>`;
  } catch (error) {
    console.warn(
      "Unable to convert Word equation:",
      error
    );

    return "";
  }
}

/* ============================================================
   CONVERT ONE WORD PARAGRAPH TO RICH TEXT

   Important:
   We deliberately read only:

   - w:t
   - w:tab
   - w:br
   - m:oMath
   - m:oMathPara

   This prevents Word formatting XML such as:

   rPr
   w:rFonts
   w:sz
   etc.

   from appearing in our text.
============================================================ */

function convertWordParagraphToRichText(
  paragraphXml
) {
  const tokens = [
    "m:oMathPara",
    "m:oMath",
    "w:t",
    "w:tab",
    "w:br",
  ];

  const output = [];

  let position = 0;

  while (position < paragraphXml.length) {
    const next = findNextTag(
      paragraphXml,
      tokens,
      position
    );

    if (
      next.index === -1 ||
      !next.tagName
    ) {
      break;
    }

    /* ========================================================
       OMML PARAGRAPH
    ======================================================== */

    if (next.tagName === "m:oMathPara") {
      const extracted =
        extractBalancedXmlElement(
          paragraphXml,
          next.index,
          "m:oMathPara"
        );

      if (extracted) {
        const innerMathMatches = [];

        const innerXml = extracted.xml;

        let mathPosition = 0;

        while (mathPosition < innerXml.length) {
          const mathIndex =
            innerXml.indexOf(
              "<m:oMath",
              mathPosition
            );

          if (mathIndex === -1) {
            break;
          }

          const mathElement =
            extractBalancedXmlElement(
              innerXml,
              mathIndex,
              "m:oMath"
            );

          if (!mathElement) {
            break;
          }

          innerMathMatches.push(
            mathElement.xml
          );

          mathPosition =
            mathElement.end;
        }

        for (const mathXml of innerMathMatches) {
          const equation =
            convertOmmlToEquationHtml(
              mathXml
            );

          if (equation) {
            output.push(equation);
          }
        }

        position = extracted.end;
        continue;
      }
    }

    /* ========================================================
       OMML EQUATION
    ======================================================== */

    if (next.tagName === "m:oMath") {
      const extracted =
        extractBalancedXmlElement(
          paragraphXml,
          next.index,
          "m:oMath"
        );

      if (extracted) {
        const equation =
          convertOmmlToEquationHtml(
            extracted.xml
          );

        if (equation) {
          output.push(equation);
        }

        position = extracted.end;
        continue;
      }
    }

    /* ========================================================
       WORD TEXT
    ======================================================== */

    if (next.tagName === "w:t") {
      const start =
        paragraphXml.indexOf(
          ">",
          next.index
        );

      const end =
        paragraphXml.indexOf(
          "</w:t>",
          start
        );

      if (
        start !== -1 &&
        end !== -1
      ) {
        const text =
          decodeXml(
            paragraphXml.slice(
              start + 1,
              end
            )
          );

        output.push(
          escapeHtml(text)
        );

        position =
          end + "</w:t>".length;

        continue;
      }
    }

    /* ========================================================
       TAB
    ======================================================== */

    if (next.tagName === "w:tab") {
      output.push(" ");
      position =
        paragraphXml.indexOf(
          ">",
          next.index
        ) + 1;

      continue;
    }

    /* ========================================================
       LINE BREAK
    ======================================================== */

    if (next.tagName === "w:br") {
      output.push("<br>");
      position =
        paragraphXml.indexOf(
          ">",
          next.index
        ) + 1;

      continue;
    }

    position =
      next.index + 1;
  }

  return output.join("").trim();
}

/* ============================================================
   EXTRACT ALL WORD PARAGRAPHS
============================================================ */

function extractParagraphsFromDocumentXml(
  documentXml
) {
  const paragraphs = [];

  const paragraphRegex =
    /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/gi;

  let match;

  while (
    (match =
      paragraphRegex.exec(
        documentXml
      )) !== null
  ) {
    const paragraphXml = match[0];

    const richText =
      convertWordParagraphToRichText(
        paragraphXml
      );

    const plainText =
      cleanRich(richText);

    paragraphs.push({
      richText,
      plainText,
    });
  }

  return paragraphs;
}

/* ============================================================
   FALLBACK TEXT EXTRACTION

   Mammoth is retained as a fallback in case direct XML
   paragraph extraction returns nothing.
============================================================ */

async function mammothFallback(buffer) {
  try {
    const result =
      await mammoth.convertToHtml({
        buffer,
      });

    const html =
      result?.value || "";

    const paragraphs = [];

    const matches =
      html.match(
        /<p[^>]*>[\s\S]*?<\/p>/gi
      ) || [];

    for (const paragraph of matches) {
      const plain =
        cleanRich(paragraph);

      if (plain) {
        paragraphs.push({
          richText: paragraph,
          plainText: plain,
        });
      }
    }

    return paragraphs;
  } catch {
    return [];
  }
}

/* ============================================================
   PARSE METADATA LINE

   Example:

   Session: 2026/2027

   Subject: Mathematics

   Classes: SSS1 SCIENCE, SSS1 COMMERCIAL, SSS1 ART

   Topics: Algebra, Number System
============================================================ */

function parseMetadataLine(line) {
  const plain = cleanRich(line);

  const match =
    plain.match(
      /^([^:]+):\s*(.*)$/
    );

  if (!match) {
    return null;
  }

  return {
    key: clean(match[1]).toLowerCase(),
    value: clean(match[2]),
  };
}

/* ============================================================
   PARSE CLASSES
============================================================ */

function parseClasses(value = "") {
  return String(value)
    .split(",")
    .map((item) => clean(item))
    .filter(Boolean);
}

/* ============================================================
   PARSE ACCEPTED ANSWERS
============================================================ */

function parseAcceptedAnswers(
  value = ""
) {
  return String(value)
    .split("|")
    .map((item) => clean(item))
    .filter(Boolean);
}

/* ============================================================
   PARSE BOOLEAN
============================================================ */

function parseBoolean(value) {
  const normalized =
    clean(value).toLowerCase();

  if (
    ["true", "yes", "1"].includes(
      normalized
    )
  ) {
    return true;
  }

  return false;
}

/* ============================================================
   PARSE QUESTION BLOCKS
============================================================ */

function parseQuestionBlocks(
  paragraphs,
  metadata
) {
  const questions = [];
  const invalidQuestions = [];

  let currentQuestion = null;
  let currentField = null;

  const finishQuestion = () => {
    if (!currentQuestion) {
      return;
    }

    currentQuestion.content =
      clean(
        currentQuestion.content
      );

    currentQuestion.explanation =
      clean(
        currentQuestion.explanation
      );

    if (
      currentQuestion.questionType ===
      "MULTIPLE_CHOICE"
    ) {
      currentQuestion.options =
        currentQuestion.options.filter(
          (option) =>
            option.content
        );
    }

    questions.push(
      currentQuestion
    );

    currentQuestion = null;
    currentField = null;
  };

  for (const paragraph of paragraphs) {
    const plain =
      paragraph.plainText;

    const rich =
      paragraph.richText;

    if (!plain) {
      continue;
    }

    /* ========================================================
       QUESTION HEADER
    ======================================================== */

    const questionHeader =
      plain.match(
        /^QUESTION\s+(\d+)/i
      );

    if (questionHeader) {
      finishQuestion();

      currentQuestion = {
        number: Number(
          questionHeader[1]
        ),

        session:
          metadata.session || "",

        subject:
          metadata.subject || "",

        classes:
          Array.isArray(
            metadata.classes
          )
            ? [
                ...metadata.classes,
              ]
            : [],

        topic:
          metadata.topic || "",

        questionType: "",

        difficulty: "",

        marks: null,

        content: "",

        contentFormat:
          "RICH_TEXT",

        options: [],

        correctAnswer: "",

        acceptedAnswers: [],

        caseSensitive: false,

        explanation: "",

        images: [],

        source: "DOCX",
      };

      currentField = null;
      continue;
    }

    if (!currentQuestion) {
      continue;
    }

    /* ========================================================
       TYPE
    ======================================================== */

    if (/^Type\s*:/i.test(plain)) {
      const richValue =
        rich.replace(
          /^Type\s*:\s*/i,
          ""
        );

      currentQuestion.questionType =
        normalizeQuestionType(
          cleanRich(richValue)
        );

      currentField =
        "questionType";

      continue;
    }

    /* ========================================================
       DIFFICULTY
    ======================================================== */

    if (
      /^Difficulty\s*:/i.test(
        plain
      )
    ) {
      const value =
        plain.replace(
          /^Difficulty\s*:\s*/i,
          ""
        );

      currentQuestion.difficulty =
        normalizeDifficulty(
          value
        );

      currentField =
        "difficulty";

      continue;
    }

    /* ========================================================
       MARKS

       Accepts:

       Marks: 1
       Marks: 2
       Marks: 3
       Marks: 4
       Marks: 10
       etc.

       There is no artificial maximum.
    ======================================================== */

    if (/^Marks\s*:/i.test(plain)) {
      const value =
        plain.replace(
          /^Marks\s*:\s*/i,
          ""
        );

      const parsedMarks =
        Number(
          String(value)
            .replace(/,/g, "")
            .trim()
        );

      currentQuestion.marks =
        Number.isFinite(
          parsedMarks
        ) &&
        parsedMarks >= 1
          ? parsedMarks
          : null;

      currentField =
        "marks";

      continue;
    }

    /* ========================================================
       QUESTION CONTENT

       IMPORTANT:
       We use the RICH version here so equations are preserved.
    ======================================================== */

    if (
      /^Question\s*:/i.test(
        plain
      )
    ) {
      const richValue =
        rich.replace(
          /^Question\s*:\s*/i,
          ""
        );

      currentQuestion.content =
        clean(richValue);

      currentField =
        "content";

      continue;
    }

    /* ========================================================
       ANSWER
    ======================================================== */

    if (
      /^Answer\s*:/i.test(
        plain
      )
    ) {
      const value =
        plain.replace(
          /^Answer\s*:\s*/i,
          ""
        );

      currentQuestion.correctAnswer =
        clean(value);

      currentField =
        "correctAnswer";

      continue;
    }

    /* ========================================================
       ACCEPTED ANSWERS
    ======================================================== */

    if (
      /^Accepted Answers\s*:/i.test(
        plain
      )
    ) {
      const value =
        plain.replace(
          /^Accepted Answers\s*:\s*/i,
          ""
        );

      currentQuestion.acceptedAnswers =
        parseAcceptedAnswers(
          value
        );

      currentField =
        "acceptedAnswers";

      continue;
    }

    /* ========================================================
       CASE SENSITIVE
    ======================================================== */

    if (
      /^Case Sensitive\s*:/i.test(
        plain
      )
    ) {
      const value =
        plain.replace(
          /^Case Sensitive\s*:\s*/i,
          ""
        );

      currentQuestion.caseSensitive =
        parseBoolean(value);

      currentField =
        "caseSensitive";

      continue;
    }

    /* ========================================================
       EXPLANATION
    ======================================================== */

    if (
      /^Explanation\s*:/i.test(
        plain
      )
    ) {
      const richValue =
        rich.replace(
          /^Explanation\s*:\s*/i,
          ""
        );

      currentQuestion.explanation =
        cleanRich(richValue);

      currentField =
        "explanation";

      continue;
    }

    /* ========================================================
       MULTIPLE CHOICE OPTIONS

       A. ...
       B. ...
       C. ...
       D. ...
    ======================================================== */

    const optionMatch =
      plain.match(
        /^([A-D])\.\s*(.*)$/i
      );

    if (
      optionMatch &&
      currentQuestion.questionType ===
        "MULTIPLE_CHOICE"
    ) {
      const label =
        optionMatch[1].toUpperCase();

      const richOption =
        rich.replace(
          /^([A-D])\.\s*/i,
          ""
        );

      currentQuestion.options.push(
        {
          label,
          content: clean(
            richOption
          ),
          image: null,
        }
      );

      currentField =
        `option_${label}`;

      continue;
    }

    /* ========================================================
       CONTINUATION LINES

       This allows multi-line questions,
       explanations and options.
    ======================================================== */

    if (
      currentField ===
      "content"
    ) {
      currentQuestion.content +=
        ` ${clean(rich)}`;

      continue;
    }

    if (
      currentField ===
      "explanation"
    ) {
      currentQuestion.explanation +=
        ` ${cleanRich(rich)}`;

      continue;
    }
  }

  finishQuestion();

  /* ==========================================================
     QUESTION VALIDATION
  ========================================================== */

  for (const question of questions) {
    const errors = [];

    if (!question.session) {
      errors.push(
        "Session is required."
      );
    }

    if (!question.subject) {
      errors.push(
        "Subject is required."
      );
    }

    if (
      !Array.isArray(
        question.classes
      ) ||
      question.classes.length === 0
    ) {
      errors.push(
        "At least one class is required."
      );
    }

    if (
      !question.questionType
    ) {
      errors.push(
        "Question type is required."
      );
    }

    if (
      !question.difficulty ||
      ![
        "EASY",
        "MEDIUM",
        "HARD",
      ].includes(
        question.difficulty
      )
    ) {
      errors.push(
        "Difficulty must be Easy, Medium or Hard."
      );
    }

    /* ========================================================
       MARKS

       1, 2, 3, 4, 5, 10, 20 etc. are all allowed.
    ======================================================== */

    if (
      question.marks === null ||
      !Number.isFinite(
        Number(question.marks)
      ) ||
      Number(question.marks) < 1
    ) {
      errors.push(
        "Marks must be a valid number greater than or equal to 1."
      );
    }

    if (
      !question.content
    ) {
      errors.push(
        "Question content is required."
      );
    }

    if (
      question.questionType ===
      "MULTIPLE_CHOICE"
    ) {
      if (
        question.options.length !== 4
      ) {
        errors.push(
          "Multiple Choice questions must have exactly four options (A-D)."
        );
      }

      if (
        !question.correctAnswer
      ) {
        errors.push(
          "Answer is required for Multiple Choice questions."
        );
      }
    }

    if (
      question.questionType ===
      "TRUE_FALSE"
    ) {
      if (
        !["TRUE", "FALSE"].includes(
          question.correctAnswer
            .toUpperCase()
        )
      ) {
        errors.push(
          "Answer must be True or False."
        );
      }
    }

    if (
      question.questionType ===
      "FILL_GAP"
    ) {
      if (
        !Array.isArray(
          question.acceptedAnswers
        ) ||
        question.acceptedAnswers
          .length === 0
      ) {
        errors.push(
          "At least one Accepted Answer is required for Fill in the Gap."
        );
      }
    }

    if (errors.length) {
      invalidQuestions.push({
        questionNumber:
          question.number,
        errors,
      });
    }
  }

  return {
    questions,
    invalidQuestions,
  };
}

/* ============================================================
   EMBEDDED IMAGE INSPECTION

   We inspect Word media files and enforce the 500 KB limit.

   The actual image URL/upload can be handled separately by
   the import workflow.
============================================================ */

async function inspectEmbeddedImages(
  zip
) {
  const embeddedImages = [];
  const warnings = [];

  const mediaFiles =
    Object.keys(zip.files).filter(
      (name) =>
        name.startsWith(
          "word/media/"
        ) &&
        !zip.files[name].dir
    );

  for (const fileName of mediaFiles) {
    try {
      const file =
        zip.files[fileName];

      const buffer =
        await file.async(
          "nodebuffer"
        );

      const size =
        buffer.length;

      const extension =
        fileName
          .split(".")
          .pop()
          .toLowerCase();

      const imageInfo = {
        fileName,
        size,
        sizeKB: Number(
          (size / 1024).toFixed(2)
        ),
        extension,
        valid:
          size <= MAX_IMAGE_SIZE,
      };

      embeddedImages.push(
        imageInfo
      );

      if (
        size > MAX_IMAGE_SIZE
      ) {
        warnings.push(
          `Embedded image "${fileName}" exceeds the 500 KB limit.`
        );
      }
    } catch (error) {
      warnings.push(
        `Unable to inspect embedded image "${fileName}".`
      );
    }
  }

  return {
    embeddedImages,
    warnings,
  };
}

/* ============================================================
   READ DOCUMENT.XML
============================================================ */

async function readDocumentXml(
  buffer
) {
  const zip =
    await JSZip.loadAsync(
      buffer
    );

  const documentFile =
    zip.file(
      "word/document.xml"
    );

  if (!documentFile) {
    throw new Error(
      "The Word document does not contain a valid document.xml file."
    );
  }

  const documentXml =
    await documentFile.async(
      "text"
    );

  return {
    zip,
    documentXml,
  };
}

/* ============================================================
   PARSE DOCUMENT METADATA

   Metadata is read before QUESTION 1.

   Expected:

   Session: 2026/2027
   Subject: Mathematics
   Classes: SSS1 SCIENCE, SSS1 COMMERCIAL, SSS1 ART
   Topics: Algebra, Number System
============================================================ */

function extractMetadata(
  paragraphs
) {
  const metadata = {
    session: "",
    subject: "",
    classes: [],
    topic: "",
  };

  for (const paragraph of paragraphs) {
    const plain =
      paragraph.plainText;

    if (
      /^QUESTION\s+\d+/i.test(
        plain
      )
    ) {
      break;
    }

    const parsed =
      parseMetadataLine(
        plain
      );

    if (!parsed) {
      continue;
    }

    switch (
      parsed.key
    ) {
      case "session":
        metadata.session =
          parsed.value;
        break;

      case "subject":
        metadata.subject =
          parsed.value;
        break;

      case "classes":
      case "class":
        metadata.classes =
          parseClasses(
            parsed.value
          );
        break;

      case "topic":
      case "topics":
        metadata.topic =
          parsed.value;
        break;

      default:
        break;
    }
  }

  return metadata;
}

/* ============================================================
   MAIN PARSER
============================================================ */

export async function parseQuestionDocx(
  buffer
) {
  if (!buffer) {
    throw new Error(
      "No Word document was provided."
    );
  }

  if (
    !Buffer.isBuffer(buffer)
  ) {
    buffer =
      Buffer.from(buffer);
  }

  if (
    buffer.length >
    MAX_DOCX_SIZE
  ) {
    throw new Error(
      "The Word document exceeds the 500 KB limit."
    );
  }

  if (
    buffer.length === 0
  ) {
    throw new Error(
      "The Word document is empty."
    );
  }

  /* ==========================================================
     READ DOCX XML
  ========================================================== */

  let zip;
  let documentXml;

  try {
    const result =
      await readDocumentXml(
        buffer
      );

    zip = result.zip;
    documentXml =
      result.documentXml;
  } catch (error) {
    throw new Error(
      "Unable to read the Word document. Please make sure it is a valid .docx file."
    );
  }

  /* ==========================================================
     EXTRACT PARAGRAPHS
  ========================================================== */

  let paragraphs =
    extractParagraphsFromDocumentXml(
      documentXml
    );

  /* ==========================================================
     FALLBACK TO MAMMOTH
  ========================================================== */

  if (
    paragraphs.length === 0
  ) {
    paragraphs =
      await mammothFallback(
        buffer
      );
  }

  if (
    paragraphs.length === 0
  ) {
    throw new Error(
      "No readable text was found in the Word document."
    );
  }

  /* ==========================================================
     METADATA
  ========================================================== */

  const metadata =
    extractMetadata(
      paragraphs
    );

  /* ==========================================================
     QUESTIONS
  ========================================================== */

  const parsed =
    parseQuestionBlocks(
      paragraphs,
      metadata
    );

  const questions =
    parsed.questions;

  const invalidQuestions =
    parsed.invalidQuestions;

  /* ==========================================================
     EMBEDDED IMAGES
  ========================================================== */

  const imageInspection =
    await inspectEmbeddedImages(
      zip
    );

  /* ==========================================================
     GLOBAL VALIDATION
  ========================================================== */

  const validation = {
    errors: [],
    warnings: [
      ...imageInspection.warnings,
    ],
  };

  if (!metadata.session) {
    validation.errors.push(
      "Session is required."
    );
  }

  if (!metadata.subject) {
    validation.errors.push(
      "Subject is required."
    );
  }

  if (
    !Array.isArray(
      metadata.classes
    ) ||
    metadata.classes.length === 0
  ) {
    validation.errors.push(
      "Classes are required."
    );
  }

  if (
    questions.length === 0
  ) {
    validation.errors.push(
      "No questions were detected in the Word document."
    );
  }

  if (
    imageInspection.embeddedImages.some(
      (image) =>
        !image.valid
    )
  ) {
    validation.errors.push(
      "One or more embedded images exceed the 500 KB limit."
    );
  }

  const valid =
    validation.errors.length === 0 &&
    invalidQuestions.length === 0;

  /* ==========================================================
     RETURN
  ========================================================== */

  return {
    success: true,

    valid,

    metadata,

    questions,

    invalidQuestions,

    validation,

    embeddedImages:
      imageInspection.embeddedImages,

    warnings:
      imageInspection.warnings,

    fileSize:
      buffer.length,

    fileSizeKB: Number(
      (
        buffer.length / 1024
      ).toFixed(2)
    ),
  };
}