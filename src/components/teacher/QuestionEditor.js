"use client";

import {
useEffect,
useMemo,
useRef,
useState,
} from "react";

import {
FaAlignCenter,
FaAlignLeft,
FaExclamationCircle,
FaAlignRight,
FaBold,
FaChevronDown,
FaImage,
FaItalic,
FaListOl,
FaListUl,
FaMinus,
FaPlus,
FaRedo,
FaSave,
FaStrikethrough,
FaSubscript,
FaSuperscript,
FaTimes,
FaUnderline,
FaUndo,
FaUpload,
} from "react-icons/fa";

import {
useEditor,
EditorContent,
NodeViewWrapper,
ReactNodeViewRenderer,
} from "@tiptap/react";

import {
Node,
mergeAttributes,
} from "@tiptap/core";

import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import Superscript from "@tiptap/extension-superscript";
import Subscript from "@tiptap/extension-subscript";
import { TextStyle } from "@tiptap/extension-text-style";

import "mathlive";

import { useToast } from "@/context/ToastContext";

/* =========================================================
CONSTANTS
========================================================= */

const QUESTION_TYPES = [
{
value: "MULTIPLE_CHOICE",
label: "Multiple Choice",
},
{
value: "TRUE_FALSE",
label: "True / False",
},
{
value: "FILL_IN_THE_GAP",
label: "Fill in the Gap",
},
];

const DIFFICULTIES = [
{
value: "EASY",
label: "Easy",
},
{
value: "MEDIUM",
label: "Medium",
},
{
value: "HARD",
label: "Hard",
},
];

const STATUS_OPTIONS = [
{
value: "DRAFT",
label: "Draft",
},
{
value: "ACTIVE",
label: "Active",
},
{
value: "INACTIVE",
label: "Inactive",
},
];

const FONT_SIZES = [
"14px",
"16px",
"18px",
"22px",
"28px",
];

const MAX_IMAGE_SIZE = 500 * 1024;

const INITIAL_OPTIONS = [
{
label: "A",
content: "",
contentType: "RICH_TEXT",
imageUrl: "",
imageAlt: "",
},
{
label: "B",
content: "",
contentType: "RICH_TEXT",
imageUrl: "",
imageAlt: "",
},
{
label: "C",
content: "",
contentType: "RICH_TEXT",
imageUrl: "",
imageAlt: "",
},
{
label: "D",
content: "",
contentType: "RICH_TEXT",
imageUrl: "",
imageAlt: "",
},
];

const LEVEL_LABELS = {
JSS1: "J.S.S. 1",
JSS2: "J.S.S. 2",
JSS3: "J.S.S. 3",
SSS1: "S.S.S. 1",
SSS2: "S.S.S. 2",
SSS3: "S.S.S. 3",
OTHER: "Other Classes",
};

/* =========================================================
HELPERS
========================================================= */

function getToken() {
if (typeof window === "undefined") {
return null;
}

return localStorage.getItem("teacherToken");
}

function normalizeClassName(name = "") {
return name
.trim()
.toUpperCase()
.replace(/[^A-Z0-9]/g, "");
}

function normalizeLevel(className = "") {
const value = normalizeClassName(className);

if (value.startsWith("JSS1")) return "JSS1";
if (value.startsWith("JSS2")) return "JSS2";
if (value.startsWith("JSS3")) return "JSS3";

if (value.startsWith("SSS1")) return "SSS1";
if (value.startsWith("SSS2")) return "SSS2";
if (value.startsWith("SSS3")) return "SSS3";

return "OTHER";
}

function groupClasses(classes = []) {
const groups = {
JSS1: [],
JSS2: [],
JSS3: [],
SSS1: [],
SSS2: [],
SSS3: [],
OTHER: [],
};

classes.forEach((classItem) => {
const level = normalizeLevel(classItem.name);


if (!groups[level]) {
  groups.OTHER.push(classItem);
  return;
}

groups[level].push(classItem);


});

return groups;
}

function getLevelFromClasses(
selectedClassIds = [],
classes = []
) {
if (!selectedClassIds.length) {
return "";
}

const selectedClasses = classes.filter((item) =>
selectedClassIds.includes(item._id)
);

if (!selectedClasses.length) {
return "";
}

const levels = [
...new Set(
selectedClasses.map((item) =>
normalizeLevel(item.name)
)
),
];

if (levels.length !== 1) {
return "";
}

return levels[0];
}

function formatBytes(bytes) {
if (!Number.isFinite(bytes)) {
return "0 KB";
}

return `${(bytes / 1024).toFixed(1)} KB`;
}

function cloneOptions() {
return INITIAL_OPTIONS.map((option) => ({
...option,
}));
}

function createEmptyQuestion() {
return {
_id: null,


content: "",

contentFormat: "RICH_TEXT",

images: [],

questionType: "MULTIPLE_CHOICE",

options: cloneOptions(),

correctAnswer: "",

acceptedAnswers: [""],

caseSensitive: false,

explanation: "",

status: "DRAFT",


};
}

/* =========================================================
FONT SIZE
========================================================= */

const FontSize = TextStyle.extend({
addAttributes() {
return {
...this.parent?.(),


  fontSize: {
    default: null,

    parseHTML: (element) =>
      element.style.fontSize || null,

    renderHTML: (attributes) => {
      if (!attributes.fontSize) {
        return {};
      }

      return {
        style: `font-size: ${attributes.fontSize}`,
      };
    },
  },
};


},
});

/* =========================================================
EQUATION NODE
========================================================= */

function EquationNodeView({
node,
}) {
const latex = node.attrs.latex || "";

return (
<NodeViewWrapper
as="span"
className="question-equation-wrapper"
style={{
display: "inline-flex",
alignItems: "center",
verticalAlign: "middle",
margin: "0 2px",
}}
>
<math-field
read-only
value={latex}
style={{
border: "0",
outline: "0",
background: "transparent",
minWidth: "20px",
fontSize: "1.05em",
padding: "0",
pointerEvents: "none",
}}
/> </NodeViewWrapper>
);
}

const EquationExtension = Node.create({
name: "questionEquation",

group: "inline",

inline: true,

atom: true,

selectable: true,

addAttributes() {
return {
latex: {
default: "",
},
};
},

parseHTML() {
return [
{
tag: "span.question-equation",
getAttrs: (element) => ({
latex:
element.getAttribute(
"data-equation"
) || element.textContent || "",
}),
},
];
},

renderHTML({
HTMLAttributes,
}) {
const latex =
HTMLAttributes.latex || "";


delete HTMLAttributes.latex;

return [
  "span",
  mergeAttributes(
    HTMLAttributes,
    {
      class:
        "question-equation",
      "data-equation":
        latex,
    }
  ),
  latex,
];


},

addNodeView() {
return ReactNodeViewRenderer(
EquationNodeView
);
},
});

/* =========================================================
SMALL UI COMPONENTS
========================================================= */

function SectionTitle({
number,
title,
description,
}) {
return ( <div className="mb-5 flex items-start gap-3"> <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-xs font-bold text-[#a90000]">
{number} </div>


  <div>
    <h2 className="text-sm font-bold text-gray-800">
      {title}
    </h2>

    {description && (
      <p className="mt-1 text-xs text-gray-400">
        {description}
      </p>
    )}
  </div>
</div>


);
}

function FormLabel({
children,
required = false,
}) {
return ( <label className="mb-2 block text-xs font-semibold text-gray-700">
{children}


  {required && (
    <span className="ml-1 text-red-500">
      *
    </span>
  )}
</label>


);
}

function ToolbarButton({
onClick,
active = false,
title,
children,
disabled = false,
}) {
return (
<button
type="button"
title={title}
disabled={disabled}
onMouseDown={(event) => {
event.preventDefault();
onClick?.();
}}
className={`flex h-8 w-8 items-center justify-center rounded-md text-xs transition ${
        active
          ? "bg-red-100 text-[#a90000]"
          : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
      } disabled:cursor-not-allowed disabled:opacity-40`}
>
{children} </button>
);
}

/* =========================================================
RICH TEXT TOOLBAR
========================================================= */

function RichTextToolbar({
editor,
onImage,
onEquation,
}) {
if (!editor) {
return null;
}

const applyFontSize = (size) => {
editor
.chain()
.focus()
.setMark("textStyle", {
fontSize: size,
})
.run();
};

return ( <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-gray-50 p-2">
<ToolbarButton
title="Bold"
active={editor.isActive("bold")}
onClick={() =>
editor
.chain()
.focus()
.toggleBold()
.run()
}
> <FaBold /> </ToolbarButton>


  <ToolbarButton
    title="Italic"
    active={editor.isActive("italic")}
    onClick={() =>
      editor
        .chain()
        .focus()
        .toggleItalic()
        .run()
    }
  >
    <FaItalic />
  </ToolbarButton>

  <ToolbarButton
    title="Underline"
    active={editor.isActive("underline")}
    onClick={() =>
      editor
        .chain()
        .focus()
        .toggleUnderline()
        .run()
    }
  >
    <FaUnderline />
  </ToolbarButton>

  <ToolbarButton
    title="Strikethrough"
    active={editor.isActive("strike")}
    onClick={() =>
      editor
        .chain()
        .focus()
        .toggleStrike()
        .run()
    }
  >
    <FaStrikethrough />
  </ToolbarButton>

  <div className="mx-1 h-5 w-px bg-gray-200" />

  <select
    defaultValue=""
    onChange={(event) => {
      if (event.target.value) {
        applyFontSize(
          event.target.value
        );
      }

      event.target.value = "";
    }}
    className="h-8 rounded-md border border-gray-200 bg-white px-2 text-[11px] text-gray-600 outline-none focus:border-[#a90000]"
    title="Font size"
  >
    <option
      value=""
      disabled
    >
      Size
    </option>

    {FONT_SIZES.map((size) => (
      <option
        key={size}
        value={size}
      >
        {size}
      </option>
    ))}
  </select>

  <div className="mx-1 h-5 w-px bg-gray-200" />

  <ToolbarButton
    title="Superscript"
    active={editor.isActive(
      "superscript"
    )}
    onClick={() =>
      editor
        .chain()
        .focus()
        .toggleSuperscript()
        .run()
    }
  >
    <FaSuperscript />
  </ToolbarButton>

  <ToolbarButton
    title="Subscript"
    active={editor.isActive(
      "subscript"
    )}
    onClick={() =>
      editor
        .chain()
        .focus()
        .toggleSubscript()
        .run()
    }
  >
    <FaSubscript />
  </ToolbarButton>

  <div className="mx-1 h-5 w-px bg-gray-200" />

  <ToolbarButton
    title="Align left"
    active={editor.isActive({
      textAlign: "left",
    })}
    onClick={() =>
      editor
        .chain()
        .focus()
        .setTextAlign("left")
        .run()
    }
  >
    <FaAlignLeft />
  </ToolbarButton>

  <ToolbarButton
    title="Align center"
    active={editor.isActive({
      textAlign: "center",
    })}
    onClick={() =>
      editor
        .chain()
        .focus()
        .setTextAlign("center")
        .run()
    }
  >
    <FaAlignCenter />
  </ToolbarButton>

  <ToolbarButton
    title="Align right"
    active={editor.isActive({
      textAlign: "right",
    })}
    onClick={() =>
      editor
        .chain()
        .focus()
        .setTextAlign("right")
        .run()
    }
  >
    <FaAlignRight />
  </ToolbarButton>

  <ToolbarButton
    title="Bullet list"
    active={editor.isActive(
      "bulletList"
    )}
    onClick={() =>
      editor
        .chain()
        .focus()
        .toggleBulletList()
        .run()
    }
  >
    <FaListUl />
  </ToolbarButton>

  <ToolbarButton
    title="Numbered list"
    active={editor.isActive(
      "orderedList"
    )}
    onClick={() =>
      editor
        .chain()
        .focus()
        .toggleOrderedList()
        .run()
    }
  >
    <FaListOl />
  </ToolbarButton>

  <div className="mx-1 h-5 w-px bg-gray-200" />

  <ToolbarButton
    title="Insert image"
    onClick={onImage}
  >
    <FaImage />
  </ToolbarButton>

  <ToolbarButton
    title="Insert equation"
    onClick={onEquation}
  >
    ∑
  </ToolbarButton>

  <div className="mx-1 h-5 w-px bg-gray-200" />

  <ToolbarButton
    title="Undo"
    disabled={!editor.can().undo()}
    onClick={() =>
      editor
        .chain()
        .focus()
        .undo()
        .run()
    }
  >
    <FaUndo />
  </ToolbarButton>

  <ToolbarButton
    title="Redo"
    disabled={!editor.can().redo()}
    onClick={() =>
      editor
        .chain()
        .focus()
        .redo()
        .run()
    }
  >
    <FaRedo />
  </ToolbarButton>
</div>


);
}

/* =========================================================
   EQUATION MODAL
========================================================= */

function EquationModal({
  open,
  onClose,
  onInsert,
}) {
  const [latex, setLatex] =
    useState("");

  const mathFieldRef =
    useRef(null);

  const examples = [
    {
      label: "Power",
      value: "x^2",
    },
    {
      label: "Square Root",
      value: "\\sqrt{x}",
    },
    {
      label: "Fraction",
      value: "\\frac{a}{b}",
    },
    {
      label: "Chemistry",
      value: "H_2SO_4",
    },
    {
      label: "Integral",
      value: "\\int_0^1 x^2 dx",
    },
    {
      label: "Quadratic",
      value:
        "x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}",
    },
  ];

  /*
    IMPORTANT:

    We deliberately do NOT use an effect to reset
    latex when the modal opens/closes.

    This avoids the React warning:

    "Calling setState synchronously within an effect..."
  */

  if (!open) {
    return null;
  }

  const insertExample = (
    value
  ) => {
    setLatex(value);

    if (mathFieldRef.current) {
      mathFieldRef.current.value =
        value;
    }
  };

  const handleInput = (
    event
  ) => {
    const value =
      event.target?.value || "";

    setLatex(value);
  };

  const handleInsert = () => {
    const value =
      latex.trim();

    if (!value) {
      return;
    }

    onInsert(value);

    setLatex("");
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-gray-800">
              Insert Equation
            </h3>

            <p className="mt-1 text-[11px] text-gray-400">
              Create mathematical formulas,
              fractions, roots, chemistry
              formulas and more.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setLatex("");
              onClose();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <FaTimes />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <div>
            <p className="mb-2 text-xs font-semibold text-gray-700">
              Equation
            </p>

            <math-field
              ref={mathFieldRef}
              onInput={handleInput}
              style={{
                width: "100%",
                minHeight: "65px",
                padding: "12px",
                border:
                  "1px solid #e5e7eb",
                borderRadius: "12px",
                fontSize: "22px",
                background: "#ffffff",
              }}
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-gray-700">
              Quick Examples
            </p>

            <div className="flex flex-wrap gap-2">
              {examples.map(
                (example) => (
                  <button
                    key={
                      example.label
                    }
                    type="button"
                    onClick={() =>
                      insertExample(
                        example.value
                      )
                    }
                    className="rounded-lg border border-gray-200 px-3 py-2 text-[11px] font-semibold text-gray-600 transition hover:border-red-200 hover:bg-red-50 hover:text-[#a90000]"
                  >
                    {
                      example.label
                    }
                  </button>
                )
              )}
            </div>
          </div>

          <div className="rounded-xl bg-red-50 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8d0000]">
              LaTeX value
            </p>

            <code className="mt-1 block break-all text-xs text-[#a90000]">
              {latex ||
                "No equation entered yet"}
            </code>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setLatex("");
                onClose();
              }}
              className="h-10 rounded-lg border border-gray-200 px-4 text-xs font-semibold text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!latex.trim()}
              onClick={
                handleInsert
              }
              className="h-10 rounded-lg bg-[#a90000] px-5 text-xs font-semibold text-white transition hover:bg-[#8d0000] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Insert Equation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
QUESTION EDITOR
========================================================= */

export default function QuestionEditor({
category = "SCHOOL_STUDENTS",
question = null,
onClose,
onSaved,
}) {
const { showToast } =
useToast();

const questionImageInputRef =
useRef(null);

const optionImageInputRefs =
useRef({});

const backUrl =
category ===
"COMMON_ENTRANCE"
? "/teacher/questions/common-entrance"
: "/teacher/questions/school-students";

const pageTitle =
category ===
"COMMON_ENTRANCE"
? "Common Entrance Question"
: "School Students Question";

/* =======================================================
DATA STATE
======================================================= */

const [subjects, setSubjects] =
useState([]);

const [classes, setClasses] =
useState([]);

const [loadingData, setLoadingData] =
useState(true);

const [saving, setSaving] =
useState(false);

const [removeConfirmation, setRemoveConfirmation] = useState(null);

/* =======================================================
GENERAL INFORMATION


 THIS IS NOW FILLED ONCE FOR
 THE WHOLE QUESTION SUBMISSION.


======================================================= */

const [generalInfo, setGeneralInfo] =
useState(() => {
if (question) {
return {
session:
question.session || "",


      subject:
        question.subject || "",

      classes:
        Array.isArray(
          question.classes
        )
          ? question.classes.map(
              (item) =>
                typeof item ===
                "string"
                  ? item
                  : item._id
            )
          : [],

      topics:
        Array.isArray(
          question.topics
        )
          ? question.topics
          : question.topic
          ? String(
              question.topic
            )
              .split(",")
              .map((item) =>
                item.trim()
              )
              .filter(Boolean)
          : [],

      difficulty:
        question.difficulty ||
        "MEDIUM",

      marks:
        question.marks ||
        1,
    };
  }

  return {
    session: "",
    subject: "",
    classes: [],
    topics: [],
    difficulty: "MEDIUM",
    marks: 1,
  };
});


const [topicInput, setTopicInput] =
useState("");

/* =======================================================
QUESTIONS


 QUESTIONS NOW CONTAIN ONLY
 QUESTION-SPECIFIC INFORMATION.


======================================================= */

const [questions, setQuestions] =
useState(() => {
if (question) {
return [
{
...createEmptyQuestion(),
...question,


        options:
          question.options
            ?.length
            ? question.options
            : cloneOptions(),

        acceptedAnswers:
          question
            .acceptedAnswers
            ?.length
            ? question.acceptedAnswers
            : [""],

        images:
          question.images ||
          [],
      },
    ];
  }

  return [
    createEmptyQuestion(),
  ];
});


const [activeQuestionIndex, setActiveQuestionIndex] =
useState(0);

const activeQuestion =
questions[
activeQuestionIndex
] || questions[0];

/* =======================================================
QUESTION EDITOR
======================================================= */

const questionEditor =
useEditor({
extensions: [
StarterKit,


    Underline,

    FontSize,

    TextAlign.configure({
      types: [
        "heading",
        "paragraph",
      ],
    }),

    Image.configure({
      inline: false,
      allowBase64: false,
    }),

    Superscript,

    Subscript,

    EquationExtension,
  ],

  content:
    activeQuestion?.content ||
    "",

  editorProps: {
    attributes: {
      class:
        "prose prose-sm max-w-none min-h-[220px] px-4 py-4 outline-none",
    },

    handlePaste: (
      view,
      event
    ) => {
      const items =
        event.clipboardData
          ?.items;

      if (!items?.length) {
        return false;
      }

      const imageItem =
        Array.from(
          items
        ).find((item) =>
          item.type.startsWith(
            "image/"
          )
        );

      if (!imageItem) {
        return false;
      }

      const file =
        imageItem.getAsFile();

      if (!file) {
        return false;
      }

      event.preventDefault();

      uploadImage(file).then(
        (uploaded) => {
          if (!uploaded) {
            return;
          }

          questionEditor
            ?.chain()
            .focus()
            .setImage({
              src: uploaded.url,
              alt:
                uploaded.originalName ||
                "Question image",
            })
            .run();

          updateActiveQuestion(
            "images",
            [
              ...(activeQuestion
                ?.images || []),
              {
                url: uploaded.url,
                publicId:
                  uploaded.publicId ||
                  "",
                width:
                  uploaded.width ||
                  null,
                height:
                  uploaded.height ||
                  null,
                format:
                  uploaded.format ||
                  "",
                originalName:
                  uploaded.originalName ||
                  "",
                size:
                  uploaded.size ||
                  null,
                sizeKB:
                  uploaded.sizeKB ||
                  null,
                alt:
                  uploaded.originalName ||
                  "Question image",
                alignment:
                  "CENTER",
              },
            ]
          );
        }
      );

      return true;
    },

    handleDrop: (
      view,
      event
    ) => {
      const files =
        event.dataTransfer
          ?.files;

      if (!files?.length) {
        return false;
      }

      const imageFile =
        Array.from(
          files
        ).find((file) =>
          file.type.startsWith(
            "image/"
          )
        );

      if (!imageFile) {
        return false;
      }

      event.preventDefault();

      uploadImage(imageFile).then(
        (uploaded) => {
          if (!uploaded) {
            return;
          }

          questionEditor
            ?.chain()
            .focus()
            .setImage({
              src: uploaded.url,
              alt:
                uploaded.originalName ||
                "Question image",
            })
            .run();

          updateActiveQuestion(
            "images",
            [
              ...(activeQuestion
                ?.images || []),
              {
                url: uploaded.url,
                publicId:
                  uploaded.publicId ||
                  "",
                width:
                  uploaded.width ||
                  null,
                height:
                  uploaded.height ||
                  null,
                format:
                  uploaded.format ||
                  "",
                originalName:
                  uploaded.originalName ||
                  "",
                size:
                  uploaded.size ||
                  null,
                sizeKB:
                  uploaded.sizeKB ||
                  null,
                alt:
                  uploaded.originalName ||
                  "Question image",
                alignment:
                  "CENTER",
              },
            ]
          );
        }
      );

      return true;
    },
  },
});


/* =======================================================
EQUATION MODAL
======================================================= */

const [equationOpen, setEquationOpen] =
useState(false);

/* =======================================================
IMAGE UI
======================================================= */

const [imageInputOpen, setImageInputOpen] =
useState(false);

const [uploadingImage, setUploadingImage] =
useState(false);

const [
uploadingOptionImage,
setUploadingOptionImage,
] = useState(null);

/* =======================================================
LOAD DATA
======================================================= */

useEffect(() => {
  let cancelled = false;

  const loadData = async () => {
    setLoadingData(true);

    try {
      const token = getToken();

      if (!token) {
        window.location.assign("/teacher/login");
        return;
      }

      const response = await fetch(
        `/api/teacher/questions?category=${encodeURIComponent(category)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("teacherToken");
        localStorage.removeItem("teacher");
        window.location.assign("/teacher/login");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load assigned subjects and classes."
        );
      }

      if (cancelled) return;

      // Use the teacher-specific data returned by the API.
      setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
      setClasses(Array.isArray(data.classes) ? data.classes : []);

      // Preserve existing selections only when they still exist.
      setGeneralInfo((current) => {
        const validSubject = (data.subjects || []).some(
          (item) =>
            String(item._id) === String(current.subject)
        );

        const validClassIds = new Set(
          (data.classes || []).map((item) => String(item._id))
        );

        return {
          ...current,
          subject: validSubject ? current.subject : "",
          classes: (current.classes || []).filter((id) =>
            validClassIds.has(String(id))
          ),
        };
      });
    } catch (error) {
      if (!cancelled) {
        showToast(
          error.message || "Unable to load assigned subjects and classes.",
          "error"
        );
      }
    } finally {
      if (!cancelled) {
        setLoadingData(false);
      }
    }
  };

  loadData();

  return () => {
    cancelled = true;
  };
}, [category, showToast]);

/* =======================================================
SYNC ACTIVE QUESTION INTO TIPTAP
======================================================= */

useEffect(() => {
if (!questionEditor) {
return;
}


const content =
  activeQuestion?.content ||
  "";

const current =
  questionEditor.getHTML();

if (current !== content) {
  questionEditor.commands.setContent(
    content,
    false
  );
}


}, [
activeQuestionIndex,
questionEditor,
]);

/* =======================================================
SYNC EDITOR CONTENT
======================================================= */

const syncEditorContent = () => {
if (!questionEditor) {
return;
}


const html =
  questionEditor.getHTML();

setQuestions(
  (current) =>
    current.map(
      (
        item,
        index
      ) =>
        index ===
        activeQuestionIndex
          ? {
              ...item,
              content:
                html,
              contentFormat:
                "RICH_TEXT",
            }
          : item
    )
);


};

/* =======================================================
MEMOS
======================================================= */
const availableClasses = useMemo(() => {
  const selectedSubject = subjects.find(
    (item) =>
      String(item._id) === String(generalInfo.subject)
  );

  if (!selectedSubject) {
    return [];
  }

  const assignedClassIds = new Set(
    (selectedSubject.assignedClasses || []).map(String)
  );

  return classes.filter((item) =>
    assignedClassIds.has(String(item._id))
  );
}, [subjects, classes, generalInfo.subject]);

const groupedClasses = useMemo(
  () => groupClasses(availableClasses),
  [availableClasses]
);


const availableSubjects = useMemo(() => {
  return subjects;
}, [subjects]);

const activeSelectedClasses =
generalInfo.classes ||
[];

const activeLevel =
useMemo(
() =>
getLevelFromClasses(
activeSelectedClasses,
classes
),
[
activeSelectedClasses,
classes,
]
);

/* =======================================================
GENERAL INFORMATION UPDATE
======================================================= */

const updateGeneralInfo = (field, value) => {
  setGeneralInfo((current) => {
    if (field === "subject") {
      return {
        ...current,
        subject: value,
        classes: [],
      };
    }

    return {
      ...current,
      [field]: value,
    };
  });
};

/* =======================================================
TOPICS


 Multiple topics are supported.
 
 Example:
 Algebra
 Linear Equations
 Quadratic Equations


======================================================= */

const addTopic = () => {
const value =
topicInput.trim();


if (!value) {
  return;
}

const topicsToAdd =
  value
    .split(",")
    .map((item) =>
      item.trim()
    )
    .filter(Boolean);

const updatedTopics = [
  ...generalInfo.topics,
];

topicsToAdd.forEach(
  (topic) => {
    const exists =
      updatedTopics.some(
        (item) =>
          item.toLowerCase() ===
          topic.toLowerCase()
      );

    if (!exists) {
      updatedTopics.push(
        topic
      );
    }
  }
);

updateGeneralInfo(
  "topics",
  updatedTopics
);

setTopicInput("");


};

const removeTopic = (
index
) => {
updateGeneralInfo(
"topics",
generalInfo.topics.filter(
(
_,
topicIndex
) =>
topicIndex !==
index
)
);
};

const handleTopicKeyDown = (
event
) => {
if (
event.key ===
"Enter" ||
event.key === ","
) {
event.preventDefault();


  addTopic();
}


};

/* =======================================================
QUESTION STATE UPDATE
======================================================= */

const updateActiveQuestion = (
field,
value
) => {
setQuestions(
(current) =>
current.map(
(
item,
index
) =>
index ===
activeQuestionIndex
? {
...item,
[field]:
value,
}
: item
)
);
};

/* =======================================================
ADD QUESTION
======================================================= */

const addQuestion = () => {
syncEditorContent();


setQuestions(
  (current) => [
    ...current,
    createEmptyQuestion(),
  ]
);

setActiveQuestionIndex(
  questions.length
);

window.scrollTo({
  top: 0,
  behavior: "smooth",
});


};


const confirmRemoval = () => {
  if (!removeConfirmation) return;

  if (removeConfirmation.type === "optionImage") {
    const { questionIndex, optionIndex } = removeConfirmation;

    setQuestions((currentQuestions) =>
      currentQuestions.map((question, qIndex) => {
        if (qIndex !== questionIndex) return question;

        return {
          ...question,
          options: question.options.map((option, oIndex) => {
            if (oIndex !== optionIndex) return option;

            return {
              ...option,
              imageUrl: "",
              imageAlt: "",
              imageWidth: null,
              imageHeight: null,
              imageSize: null,
              image: null,
            };
          }),
        };
      })
    );

    showToast("Option image removed successfully.", "success");
  }

  if (removeConfirmation.type === "question") {
    removeQuestionConfirmed(removeConfirmation.questionIndex);
  }

  setRemoveConfirmation(null);
};

/* =======================================================
REMOVE QUESTION
======================================================= */
const removeQuestionConfirmed = (index) => {
  if (questions.length === 1) {
    showToast(
      "At least one question is required.",
      "warning"
    );
    return;
  }

  setQuestions((currentQuestions) =>
    currentQuestions.filter(
      (_, questionIndex) => questionIndex !== index
    )
  );

  setActiveQuestionIndex((current) => {
    if (index < current) {
      return current - 1;
    }

    if (index === current) {
      return Math.max(
        0,
        current - 1
      );
    }

    return current;
  });
};

const removeQuestion = (index) => {
  if (questions.length === 1) {
    showToast(
      "At least one question is required.",
      "warning"
    );
    return;
  }

  const confirmed = window.confirm(
    `Remove Question ${index + 1}?`
  );

  if (!confirmed) {
    return;
  }

  removeQuestionConfirmed(index);
};

/* =======================================================
CLASS SELECTION
======================================================= */

const toggleClass = (
classId
) => {
const current =
generalInfo.classes ||
[];


const updated =
  current.includes(
    classId
  )
    ? current.filter(
        (id) =>
          id !==
          classId
      )
    : [
        ...current,
        classId,
      ];

updateGeneralInfo(
  "classes",
  updated
);


};

const selectLevelClasses = (
levelKey
) => {
const group =
groupedClasses[
levelKey
] || [];


if (!group.length) {
  return;
}

const ids =
  group.map(
    (item) =>
      item._id
  );

const allSelected =
  ids.every((id) =>
    activeSelectedClasses.includes(
      id
    )
  );

const updated =
  allSelected
    ? activeSelectedClasses.filter(
        (id) =>
          !ids.includes(
            id
          )
      )
    : [
        ...activeSelectedClasses,
        ...ids.filter(
          (id) =>
            !activeSelectedClasses.includes(
              id
            )
        ),
      ];

updateGeneralInfo(
  "classes",
  updated
);


};

/* =======================================================
QUESTION TYPE
======================================================= */

const handleQuestionTypeChange =
(value) => {
const updated = {
questionType:
value,
};


  if (
    value !==
    "MULTIPLE_CHOICE"
  ) {
    updated.options =
      cloneOptions();
  }

  if (
    value ===
    "TRUE_FALSE"
  ) {
    updated.correctAnswer =
      "";
  }

  if (
    value ===
    "FILL_IN_THE_GAP"
  ) {
    updated.correctAnswer =
      "";
  }

  setQuestions(
    (current) =>
      current.map(
        (
          item,
          index
        ) =>
          index ===
          activeQuestionIndex
            ? {
                ...item,
                ...updated,
              }
            : item
      )
  );
};


/* =======================================================
OPTIONS
======================================================= */

const updateOption = (
index,
field,
value
) => {
const current =
activeQuestion
?.options ||
cloneOptions();


const updated =
  current.map(
    (
      option,
      optionIndex
    ) =>
      optionIndex ===
      index
        ? {
            ...option,
            [field]:
              value,
          }
        : option
  );

updateActiveQuestion(
  "options",
  updated
);


};

/* =======================================================
FILL-IN ANSWERS
======================================================= */

const updateAcceptedAnswer = (
index,
value
) => {
const current =
activeQuestion
?.acceptedAnswers ||
[""];


updateActiveQuestion(
  "acceptedAnswers",
  current.map(
    (
      answer,
      answerIndex
    ) =>
      answerIndex ===
      index
        ? value
        : answer
  )
);


};

const addAcceptedAnswer =
() => {
const current =
activeQuestion
?.acceptedAnswers ||
[""];


  updateActiveQuestion(
    "acceptedAnswers",
    [
      ...current,
      "",
    ]
  );
};


const removeAcceptedAnswer =
(index) => {
const current =
activeQuestion
?.acceptedAnswers ||
[""];


  updateActiveQuestion(
    "acceptedAnswers",
    current.filter(
      (
        _,
        answerIndex
      ) =>
        answerIndex !==
        index
    )
  );
};



/* =======================================================
   QUESTION / OPTION IMAGE UPLOAD
======================================================= */

const uploadImage = async (file) => {
  if (!file) {
    return null;
  }

  try {
    const token =
      localStorage.getItem("teacherToken");

    if (!token) {
      window.location.assign(
        "/teacher/login"
      );

      return null;
    }

    const formData =
      new FormData();

    formData.append(
      "file",
      file
    );

    const response =
      await fetch(
        "/api/teacher/questions/upload-image",
        {
          method: "POST",

          headers: {
            Authorization:
              `Bearer ${token}`,
          },

          body: formData,
        }
      );

    const data =
      await response.json();

    /* -----------------------------------------------
       AUTHENTICATION
    ----------------------------------------------- */

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      localStorage.removeItem(
        "teacherToken"
      );

      localStorage.removeItem(
        "teacher"
      );

      window.location.assign(
        "/teacher/login"
      );

      return null;
    }

    /* -----------------------------------------------
       UPLOAD ERROR
    ----------------------------------------------- */

    if (
      !response.ok ||
      !data.success
    ) {
      throw new Error(
        data.message ||
          "Unable to upload image."
      );
    }

    /* -----------------------------------------------
       RETURN CLOUDINARY IMAGE DATA
    ----------------------------------------------- */

    return (
      data.image || null
    );
  } catch (error) {
    console.error(
      "IMAGE UPLOAD ERROR:",
      error
    );

    showToast(
      error.message ||
        "Unable to upload image. Please try again.",
      "error"
    );

    return null;
  }
};

/* =======================================================
QUESTION IMAGE
======================================================= */

const handleQuestionImageSelected =
async (
event
) => {
const file =
event.target
.files?.[0];


  event.target.value =
    "";

  if (!file) {
    return;
  }

  setUploadingImage(
    true
  );

  try {
    const uploaded =
      await uploadImage(
        file
      );

    if (!uploaded) {
      return;
    }

    questionEditor
      ?.chain()
      .focus()
      .setImage({
        src: uploaded.url,
        alt:
          uploaded.originalName ||
          "Question image",
      })
      .run();

    const current =
      activeQuestion
        ?.images || [];

    updateActiveQuestion(
      "images",
      [
        ...current,
        {
          url:
            uploaded.url,
          publicId:
            uploaded.publicId ||
            "",
          width:
            uploaded.width ||
            null,
          height:
            uploaded.height ||
            null,
          format:
            uploaded.format ||
            "",
          originalName:
            uploaded.originalName ||
            "",
          size:
            uploaded.size ||
            null,
          sizeKB:
            uploaded.sizeKB ||
            null,
          alt:
            uploaded.originalName ||
            "Question image",
          alignment:
            "CENTER",
        },
      ]
    );

    showToast(
      "Question image uploaded successfully.",
      "success"
    );
  } finally {
    setUploadingImage(
      false
    );
  }
};


/* =======================================================
OPTION IMAGE
======================================================= */
const handleOptionImageSelected = async (
  event,
  index
) => {
  const file = event.target.files?.[0];

  event.target.value = "";

  if (!file) {
    return;
  }

  setUploadingOptionImage(index);

  try {
    const uploaded = await uploadImage(file);

    if (!uploaded) {
      return;
    }

    const current =
      activeQuestion?.options ||
      cloneOptions();

    const updated = current.map(
      (option, optionIndex) =>
        optionIndex === index
          ? {
              ...option,

              /*
               * Keep these fields for the
               * current frontend compatibility.
               */
              imageUrl:
                uploaded.url,

              imageAlt:
                uploaded.originalName ||
                `Option ${
                  option.label || ""
                }`,

              imageWidth:
                uploaded.width ||
                null,

              imageHeight:
                uploaded.height ||
                null,

              imageSize:
                uploaded.size ||
                null,

              /*
               * IMPORTANT:
               *
               * Also store the complete image
               * object because this matches
               * the MongoDB Question schema.
               */
              image: {
                url:
                  uploaded.url,

                alt:
                  uploaded.originalName ||
                  `Option ${
                    option.label || ""
                  }`,

                width:
                  uploaded.width ||
                  null,

                height:
                  uploaded.height ||
                  null,

                alignment:
                  "CENTER",

                size:
                  uploaded.size ||
                  null,
              },
            }
          : option
    );

    updateActiveQuestion(
      "options",
      updated
    );

    showToast(
      `Option ${
        activeQuestion?.options?.[
          index
        ]?.label || ""
      } image uploaded successfully.`,
      "success"
    );
  } finally {
    setUploadingOptionImage(null);
  }
};


/* =======================================================
REMOVE QUESTION IMAGE
======================================================= */

const removeQuestionImage =
(index) => {
const current =
activeQuestion
?.images || [];


  const imageToRemove =
    current[index];

  if (
    questionEditor &&
    imageToRemove?.url
  ) {
    const {
      state,
    } =
      questionEditor;

    const transaction =
      state.tr;

    let removed =
      false;

    state.doc.descendants(
      (
        node,
        position
      ) => {
        if (removed) {
          return false;
        }

        if (
          node.type
            .name ===
            "image" &&
          node.attrs.src ===
            imageToRemove.url
        ) {
          transaction.delete(
            position,
            position +
              node.nodeSize
          );

          removed =
            true;

          return false;
        }

        return true;
      }
    );

    if (removed) {
      questionEditor.view.dispatch(
        transaction
      );
    }
  }

  updateActiveQuestion(
    "images",
    current.filter(
      (
        _,
        imageIndex
      ) =>
        imageIndex !==
        index
    )
  );
};


/* =======================================================
EQUATION
======================================================= */

const insertEquation = (
latex
) => {
if (
!questionEditor ||
!latex?.trim()
) {
return;
}


const cleanLatex =
  latex.trim();

questionEditor
  .chain()
  .focus()
  .insertContent({
    type:
      "questionEquation",
    attrs: {
      latex:
        cleanLatex,
    },
  })
  .run();

questionEditor
  .chain()
  .focus()
  .insertContent(
    " "
  )
  .run();


};

/* =======================================================
VALIDATION
======================================================= */

const validateGeneralInformation =
() => {
if (
!generalInfo.session?.trim()
) {
showToast(
"Please enter the academic session.",
"warning"
);


    return false;
  }

  if (!generalInfo.subject) {
    showToast(
      "Please select a subject.",
      "warning"
    );

    return false;
  }

  if (
    !generalInfo.classes?.length
  ) {
    showToast(
      "Please select at least one class.",
      "warning"
    );

    return false;
  }

  const level =
    getLevelFromClasses(
      generalInfo.classes,
      classes
    );

  if (!level) {
    showToast(
      "Selected classes must belong to the same level.",
      "warning"
    );

    return false;
  }

  const numericMarks =
    Number(
      generalInfo.marks
    );

  if (
    !Number.isFinite(
      numericMarks
    ) ||
    numericMarks <= 0
  ) {
    showToast(
      "Marks must be greater than zero.",
      "warning"
    );

    return false;
  }

  return true;
};


const validateSingleQuestion =
(
item,
index,
contentOverride
) => {
const questionHTML =
index === activeQuestionIndex
? contentOverride ??
(questionEditor?.getHTML() ||
item.content ||
"")
: item.content || "";


  const plainText =
    questionHTML
      .replace(
        /<[^>]*>/g,
        " "
      )
      .trim();

  if (
    !plainText &&
    !questionHTML.includes(
      "<img"
    ) &&
    !questionHTML.includes(
      "question-equation"
    )
  ) {
    showToast(
      `Question ${
        index + 1
      }: Please enter the question content.`,
      "warning"
    );

    return false;
  }

  if (!item.questionType) {
    showToast(
      `Question ${
        index + 1
      }: Please select a question type.`,
      "warning"
    );

    return false;
  }

  if (
    item.questionType ===
    "MULTIPLE_CHOICE"
  ) {
    const hasInvalidOption =
      (
        item.options ||
        []
      ).some(
        (option) =>
          !option.content?.trim() &&
          !option.imageUrl
      );

    if (
      hasInvalidOption
    ) {
      showToast(
        `Question ${
          index + 1
        }: Please complete all four options or provide an image for each missing option.`,
        "warning"
      );

      return false;
    }

    if (
      !item.correctAnswer
    ) {
      showToast(
        `Question ${
          index + 1
        }: Please select the correct answer.`,
        "warning"
      );

      return false;
    }
  }

  if (
    item.questionType ===
    "TRUE_FALSE"
  ) {
    if (
      !item.correctAnswer
    ) {
      showToast(
        `Question ${
          index + 1
        }: Please select True or False as the correct answer.`,
        "warning"
      );

      return false;
    }
  }

  if (
    item.questionType ===
    "FILL_IN_THE_GAP"
  ) {
    const validAnswers =
      (
        item.acceptedAnswers ||
        []
      ).filter(
        (answer) =>
          answer.trim()
      );

    if (
      !validAnswers.length
    ) {
      showToast(
        `Question ${
          index + 1
        }: Please enter at least one accepted answer.`,
        "warning"
      );

      return false;
    }
  }

  return true;
};


const validateAllQuestions =
(preparedQuestions) => {
if (
!validateGeneralInformation()
) {
return false;
}


  for (
    let index = 0;
    index <
    preparedQuestions.length;
    index++
  ) {
    const item =
      preparedQuestions[
        index
      ];

    if (
      !validateSingleQuestion(
        item,
        index,
        index ===
          activeQuestionIndex
          ? item.content
          : undefined
      )
    ) {
      return false;
    }
  }

  return true;
};


/* =======================================================
SAVE ALL QUESTIONS
======================================================= */

const handleSave = async () => {
if (saving) {
return;
}


const latestContent =
  questionEditor
    ?.getHTML() ||
  activeQuestion?.content ||
  "";

const preparedQuestions =
  questions.map(
    (
      item,
      index
    ) =>
      index ===
      activeQuestionIndex
        ? {
            ...item,
            content:
              latestContent,
            contentFormat:
              "RICH_TEXT",
          }
        : item
  );

if (
  !validateAllQuestions(
    preparedQuestions
  )
) {
  return;
}

const token =
  getToken();

if (!token) {
  window.location.assign(
    "/teacher/login"
  );

  return;
}

setSaving(true);

try {
  const editingExisting =
    Boolean(
      question?._id
    );

  /*
   * GENERAL INFORMATION
   * IS APPLIED TO EVERY QUESTION.
   */

  const generalPayload = {
    session:
      generalInfo.session.trim(),

    subject:
      generalInfo.subject,

    classes:
      generalInfo.classes,

    level:
      getLevelFromClasses(
        generalInfo.classes,
        classes
      ),

    topics:
      generalInfo.topics || [],

    /*
     * Keep a topic string too for
     * compatibility with the
     * current schema until the
     * POST route is updated.
     */
    topic:
      generalInfo.topics.join(
        ", "
      ),

    difficulty:
      generalInfo.difficulty,

    marks:
      Number(
        generalInfo.marks
      ),
  };

  /* =================================================
     EDIT EXISTING QUESTION
  ================================================= */

  if (
    editingExisting
  ) {
    const item =
      preparedQuestions[0];

    const payload = {
      category,

      ...generalPayload,

      content:
        item.content || "",

      contentFormat:
        "RICH_TEXT",

      images:
        item.images || [],

      questionType:
        item.questionType,

      options:
        item.questionType ===
        "MULTIPLE_CHOICE"
          ? item.options ||
            []
          : [],

      correctAnswer:
        item.questionType ===
        "FILL_IN_THE_GAP"
          ? null
          : item.correctAnswer,

      acceptedAnswers:
        item.questionType ===
        "FILL_IN_THE_GAP"
          ? (
              item.acceptedAnswers ||
              []
            )
              .map(
                (
                  answer
                ) =>
                  answer.trim()
              )
              .filter(
                Boolean
              )
          : [],

      caseSensitive:
        Boolean(
          item.caseSensitive
        ),

      explanation:
        item.explanation?.trim() ||
        "",

      status:
        item.status,
    };

    const response =
      await fetch(
        `/api/teacher/questions?id=${encodeURIComponent(
          item._id
        )}`,
        {
          method: "PUT",

          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify(
            payload
          ),
        }
      );

    const data =
      await response.json();

    if (
      response.status ===
        401 ||
      response.status ===
        403
    ) {
      localStorage.removeItem(
        "teacherToken"
      );

      localStorage.removeItem(
        "teacher"
      );

      window.location.assign(
        "/teacher/login"
      );

      return;
    }

    if (
      !response.ok ||
      !data.success
    ) {
      throw new Error(
        data.message ||
          "Unable to update question."
      );
    }

    showToast(
      "Question updated successfully.",
      "success"
    );

    onSaved?.(
      data.question
    );

    if (onClose) {
      onClose();
    } else {
      window.location.assign(
        backUrl
      );
    }

    return;
  }

  /* =================================================
     CREATE MULTIPLE QUESTIONS
  ================================================= */

  const payloadQuestions =
    preparedQuestions.map(
      (item) => ({
        category,

        ...generalPayload,

        content:
          item.content || "",

        contentFormat:
          "RICH_TEXT",

        images:
          item.images || [],

        questionType:
          item.questionType,

        options:
  item.questionType ===
  "MULTIPLE_CHOICE"
    ? (item.options || []).map(
        (option) => ({
          ...option,

          image:
            option.image?.url
              ? {
                  url:
                    option.image.url,

                  alt:
                    option.image.alt ||
                    option.imageAlt ||
                    "",

                  width:
                    option.image.width ??
                    option.imageWidth ??
                    null,

                  height:
                    option.image.height ??
                    option.imageHeight ??
                    null,

                  alignment:
                    option.image
                      .alignment ||
                    "CENTER",

                  size:
                    option.image.size ??
                    option.imageSize ??
                    null,
                }
              : option.imageUrl
              ? {
                  url:
                    option.imageUrl,

                  alt:
                    option.imageAlt ||
                    "",

                  width:
                    option.imageWidth ??
                    null,

                  height:
                    option.imageHeight ??
                    null,

                  alignment:
                    "CENTER",

                  size:
                    option.imageSize ??
                    null,
                }
              : null,
        })
      )
    : [],

        correctAnswer:
          item.questionType ===
          "FILL_IN_THE_GAP"
            ? null
            : item.correctAnswer,

        acceptedAnswers:
          item.questionType ===
          "FILL_IN_THE_GAP"
            ? (
                item.acceptedAnswers ||
                []
              )
                .map(
                  (
                    answer
                  ) =>
                    answer.trim()
                )
                .filter(
                  Boolean
                )
            : [],

        caseSensitive:
          Boolean(
            item.caseSensitive
          ),

        explanation:
          item.explanation?.trim() ||
          "",

        status:
          item.status,
      })
    );

  const response =
    await fetch(
      "/api/teacher/questions",
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          category,

          /*
           * General information is
           * intentionally repeated in
           * each question object here
           * because the backend will
           * later decide how to store
           * the batch.
           */

          session:
            generalInfo.session.trim(),

          subject:
            generalInfo.subject,

          classes:
            generalInfo.classes,

          level:
            getLevelFromClasses(
              generalInfo.classes,
              classes
            ),

          topics:
            generalInfo.topics || [],

          topic:
            generalInfo.topics.join(
              ", "
            ),

          difficulty:
            generalInfo.difficulty,

          marks:
            Number(
              generalInfo.marks
            ),

          questions:
            payloadQuestions,
        }),
      }
    );

  const data =
    await response.json();

  if (
    response.status ===
      401 ||
    response.status ===
      403
  ) {
    localStorage.removeItem(
      "teacherToken"
    );

    localStorage.removeItem(
      "teacher"
    );

    window.location.assign(
      "/teacher/login"
    );

    return;
  }

  if (
  !response.ok ||
  !data.success
) {
  const backendErrors = Array.isArray(
    data.errors
  )
    ? data.errors
        .map((item) => {
          if (
            typeof item === "string"
          ) {
            return item;
          }

          return `Question ${
            item.index || ""
          }: ${
            item.message ||
            "Unknown error"
          }`;
        })
        .join("\n")
    : "";

  throw new Error(
    backendErrors ||
      data.message ||
      "Unable to save questions."
  );
}

  if (
  Array.isArray(data.errors) &&
  data.errors.length > 0
) {
  const errorDetails =
    data.errors
      .map((item) => {
        if (
          typeof item === "string"
        ) {
          return item;
        }

        return `Question ${
          item.index || ""
        }: ${
          item.message ||
          "Unknown error"
        }`;
      })
      .join("\n");

  showToast(
    `${
      data.count || 0
    } question(s) saved, but ${
      data.errors.length
    } question(s) failed.\n\n${errorDetails}`,
    "error"
  );
} else {
  showToast(
    `${payloadQuestions.length} ${
      payloadQuestions.length ===
      1
        ? "question"
        : "questions"
    } saved successfully.`,
    "success"
  );
}

  onSaved?.(
    data.questions ||
      data.question
  );

  if (onClose) {
    onClose();
  } else {
    window.location.assign(
      backUrl
    );
  }
} catch (error) {
  showToast(
    error.message ||
      "Unable to save questions.",
    "error"
  );
} finally {
  setSaving(false);
}


};

/* =======================================================
LOADING
======================================================= */

if (loadingData) {
return ( <div className="flex min-h-[60vh] items-center justify-center"> <div className="text-center"> <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-red-100 border-t-[#a90000]" />


      <p className="mt-4 text-sm font-semibold text-gray-600">
        Loading question editor...
      </p>
    </div>
  </div>
);


}

/* =======================================================
RENDER
======================================================= */

return ( <div className="min-h-screen bg-gray-50"> <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 lg:px-8">


    {/* =================================================
        HEADER
    ================================================= */}

    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <button
          type="button"
          onClick={() =>
            onClose
              ? onClose()
              : window.location.assign(
                  backUrl
                )
          }
          className="mb-2 text-xs font-semibold text-[#a90000] hover:text-[#680000]"
        >
          ← Back to Question Bank
        </button>

        <h1 className="text-xl font-bold text-gray-800 sm:text-2xl">
          {question
            ? "Edit Question"
            : "Question Editor"}
        </h1>

        <p className="mt-1 text-xs text-gray-400">
          {pageTitle} •{" "}
          {category ===
          "COMMON_ENTRANCE"
            ? "Common Entrance"
            : "School Students"}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#a90000]">
            Questions
          </p>

          <p className="mt-0.5 text-sm font-bold text-[#8d0000]">
            {questions.length}
          </p>
        </div>

        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#a90000]">
            Maximum Image
          </p>

          <p className="mt-0.5 text-sm font-bold text-[#8d0000]">
            500 KB
          </p>
        </div>
      </div>
    </div>

    {/* =================================================
        GENERAL INFORMATION
    ================================================= */}

    <div className="mb-5 rounded-2xl border border-red-100 bg-white p-5 shadow-sm">

      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-sm font-bold text-[#a90000]">
          1
        </div>

        <div>
          <h2 className="text-sm font-bold text-gray-800">
            General Information
          </h2>

          <p className="mt-1 text-xs leading-5 text-gray-400">
            Enter this information once.
            It will automatically apply
            to every question in this
            submission.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-red-100 bg-red-50 p-4">
        <p className="text-xs font-semibold text-[#8d0000]">
          Batch Question Entry
        </p>

        <p className="mt-1 text-[11px] leading-5 text-red-700/70">
          After completing these details,
          you only need to enter the
          individual questions below.
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* SESSION */}

        <div>
          <FormLabel required>
            Academic Session
          </FormLabel>

          <input
            type="text"
            value={
              generalInfo.session
            }
            onChange={(
              event
            ) =>
              updateGeneralInfo(
                "session",
                event.target
                  .value
              )
            }
            placeholder="e.g. 2026/2027"
            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-700 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
          />
        </div>

        {/* SUBJECT */}

        <div>
          <FormLabel required>
            Subject
          </FormLabel>

          <div className="relative">
            <select
              value={
                generalInfo.subject
              }
              onChange={(
                event
              ) =>
                updateGeneralInfo(
                  "subject",
                  event.target
                    .value
                )
              }
              className="h-11 w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 pr-10 text-sm text-gray-700 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
            >
              <option value="">
                Select subject
              </option>

              {availableSubjects.map(
                (item) => (
                  <option
                    key={
                      item._id
                    }
                    value={
                      item._id
                    }
                  >
                    {
                      item.name
                    }
                  </option>
                )
              )}
            </select>

            <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-gray-400" />
          </div>
        </div>
      </div>

      {/* CLASSES */}

      <div className="mt-5">
        <FormLabel required>
          Classes
        </FormLabel>

        <p className="mb-3 text-[11px] text-gray-400">
          Select all classes this batch
          of questions applies to. All
          selected classes must belong
          to the same level.
        </p>

        <div className="space-y-4">
          {Object.entries(
            groupedClasses
          ).map(
            ([
              groupName,
              groupItems,
            ]) => {
              if (
                !groupItems.length
              ) {
                return null;
              }

              const groupIds =
                groupItems.map(
                  (item) =>
                    item._id
                );

              const allSelected =
                groupIds.every(
                  (id) =>
                    activeSelectedClasses.includes(
                      id
                    )
                );

              return (
                <div
                  key={
                    groupName
                  }
                  className="rounded-xl border border-gray-100 bg-gray-50 p-4"
                >
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-bold text-gray-700">
                      {
                        LEVEL_LABELS[
                          groupName
                        ]
                      }
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        selectLevelClasses(
                          groupName
                        )
                      }
                      className="inline-flex items-center gap-2 self-start rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-[#a90000] hover:bg-red-50 sm:self-auto"
                    >
                      {allSelected ? (
                        <>
                          <FaMinus />
                          Clear Level
                        </>
                      ) : (
                        <>
                          <FaPlus />
                          Select Level
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {groupItems.map(
                      (
                        classItem
                      ) => {
                        const checked =
                          activeSelectedClasses.includes(
                            classItem._id
                          );

                        return (
                          <label
                            key={
                              classItem._id
                            }
                            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                              checked
                                ? "border-red-200 bg-red-50"
                                : "border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={
                                checked
                              }
                              onChange={() =>
                                toggleClass(
                                  classItem._id
                                )
                              }
                              className="h-4 w-4 rounded border-gray-300 accent-[#a90000]"
                            />

                            <div>
                              <p
                                className={`text-sm font-semibold ${
                                  checked
                                    ? "text-[#8d0000]"
                                    : "text-gray-700"
                                }`}
                              >
                                {
                                  classItem.name
                                }
                              </p>

                              {classItem.code && (
                                <p className="mt-0.5 text-[10px] text-gray-400">
                                  {
                                    classItem.code
                                  }
                                </p>
                              )}
                            </div>
                          </label>
                        );
                      }
                    )}
                  </div>
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* SELECTED CLASS SUMMARY */}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-red-50 p-3">
          <p className="text-xs text-[#8d0000]">
            <strong>
              Selected:
            </strong>{" "}
            {
              activeSelectedClasses.length
            }{" "}
            {activeSelectedClasses.length ===
            1
              ? "class"
              : "classes"}
          </p>
        </div>

        <div className="rounded-xl bg-gray-50 p-3">
          <p className="text-xs text-gray-600">
            <strong>
              Level:
            </strong>{" "}
            {activeLevel
              ? LEVEL_LABELS[
                  activeLevel
                ]
              : activeSelectedClasses.length
              ? "Mixed levels"
              : "Not selected"}
          </p>
        </div>
      </div>

      {/* TOPICS */}

      <div className="mt-5">
        <FormLabel>
          Topics
        </FormLabel>

        <p className="mb-3 text-[11px] text-gray-400">
          Add one or more topics. Press
          Enter or comma after each
          topic.
        </p>

        <div className="rounded-xl border border-gray-200 bg-white p-3 focus-within:border-[#a90000] focus-within:ring-2 focus-within:ring-red-100">
          <div className="flex flex-wrap gap-2">
            {generalInfo.topics.map(
              (
                topic,
                index
              ) => (
                <span
                  key={`${topic}-${index}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-[#8d0000]"
                >
                  {topic}

                  <button
                    type="button"
                    onClick={() =>
                      removeTopic(
                        index
                      )
                    }
                    className="text-red-400 hover:text-red-700"
                  >
                    <FaTimes />
                  </button>
                </span>
              )
            )}

            <input
              type="text"
              value={
                topicInput
              }
              onChange={(
                event
              ) =>
                setTopicInput(
                  event.target
                    .value
                )
              }
              onKeyDown={
                handleTopicKeyDown
              }
              onBlur={() => {
                if (
                  topicInput.trim()
                ) {
                  addTopic();
                }
              }}
              placeholder={
                generalInfo.topics
                  .length
                  ? "Add another topic..."
                  : "e.g. Algebra"
              }
              className="min-w-[180px] flex-1 border-0 bg-transparent px-1 py-2 text-sm text-gray-700 outline-none"
            />
          </div>
        </div>

        <p className="mt-2 text-[10px] text-gray-400">
          Example: Algebra, Linear
          Equations, Quadratic Equations.
        </p>
      </div>

      {/* DIFFICULTY + MARKS */}

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <FormLabel>
            Difficulty
          </FormLabel>

          <div className="relative">
            <select
              value={
                generalInfo.difficulty
              }
              onChange={(
                event
              ) =>
                updateGeneralInfo(
                  "difficulty",
                  event.target
                    .value
                )
              }
              className="h-11 w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 pr-10 text-sm text-gray-700 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
            >
              {DIFFICULTIES.map(
                (item) => (
                  <option
                    key={
                      item.value
                    }
                    value={
                      item.value
                    }
                  >
                    {
                      item.label
                    }
                  </option>
                )
              )}
            </select>

            <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-gray-400" />
          </div>
        </div>

        <div>
          <FormLabel required>
            Marks Per Question
          </FormLabel>

          <input
            type="number"
            min="1"
            step="1"
            value={
              generalInfo.marks
            }
            onChange={(
              event
            ) =>
              updateGeneralInfo(
                "marks",
                event.target
                  .value
              )
            }
            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-700 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
          />
        </div>
      </div>
    </div>

    {/* =================================================
        QUESTION LIST
    ================================================= */}

    <div className="mb-5 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold text-gray-700">
            Questions
          </p>

          <p className="mt-1 text-[11px] text-gray-400">
            Add as many questions as
            you need. The general
            information above applies
            to all of them.
          </p>
        </div>

        {!question && (
              <button
                type="button"
                onClick={addQuestion}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#8d0000]"
              >
                <FaPlus />
                Add Question
              </button>
            )}
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {questions.map(
          (
            item,
            index
          ) => (
            <button
              key={
                item._id ||
                `question-${index}`
              }
              type="button"
              onClick={() => {
                syncEditorContent();

                setActiveQuestionIndex(
                  index
                );
              }}
              className={`group flex min-w-[120px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                activeQuestionIndex ===
                index
                  ? "border-red-200 bg-red-50 text-[#8d0000]"
                  : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${
                  activeQuestionIndex ===
                  index
                    ? "bg-[#a90000] text-white"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {index +
                  1}
              </span>

              <span className="text-[11px] font-semibold">
                Question{" "}
                {index +
                  1}
              </span>
            </button>
          )
        )}
      </div>
    </div>

    {/* =================================================
        ACTIVE QUESTION
    ================================================= */}

    <div className="space-y-5">

      {/* =================================================
          QUESTION CONTENT
      ================================================= */}

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">

        <div className="mb-5 flex items-start justify-between gap-3">
          <SectionTitle
            number="2"
            title={`Question ${
              activeQuestionIndex +
              1
            }`}
            description="Enter the question, format it, upload images or insert equations."
          />

          
          <button
            type="button"
            onClick={() => {
              if (questions.length === 1) {
                showToast(
                  "At least one question is required.",
                  "warning"
                );
                return;
              }

              setRemoveConfirmation({
                type: "question",
                questionIndex: activeQuestionIndex,
              });
            }}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-red-100 px-3 text-[10px] font-semibold text-red-500 hover:bg-red-50"
          >
            <FaTimes />
            Remove
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200">
          <RichTextToolbar
            editor={
              questionEditor
            }
            onImage={() =>
              setImageInputOpen(
                true
              )
            }
            onEquation={() =>
              setEquationOpen(
                true
              )
            }
          />

          <div className="question-editor-content">
             <EditorContent
                editor={questionEditor}
              />
           </div>
        </div>

        {/* IMAGE INPUT */}

        {imageInputOpen && (
          <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-gray-700">
                  Insert Question Image
                </p>

                <p className="mt-1 text-[11px] leading-5 text-gray-500">
                  JPG, PNG, WEBP or GIF.
                  Maximum size is
                  500 KB.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setImageInputOpen(
                    false
                  )
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-white hover:text-gray-700"
              >
                <FaTimes />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                ref={
                  questionImageInputRef
                }
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={
                  handleQuestionImageSelected
                }
                className="hidden"
              />

              <button
                type="button"
                disabled={
                  uploadingImage
                }
                onClick={() =>
                  questionImageInputRef.current?.click()
                }
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 text-xs font-semibold text-white transition hover:bg-[#8d0000] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploadingImage ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <FaUpload />
                    Choose Image
                  </>
                )}
              </button>

              <p className="text-[10px] text-gray-400">
                You can also paste or
                drag an image directly
                into the question editor.
              </p>
            </div>
          </div>
        )}

        {/* QUESTION IMAGES */}

        {(
          activeQuestion?.images ||
          []
        ).length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-bold text-gray-600">
              Question Images
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                activeQuestion
                  ?.images ||
                []
              ).map(
                (
                  image,
                  index
                ) => (
                  <div
                    key={`${image.url}-${index}`}
                    className="relative overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
                  >
                    <img
                      src={
                        image.url
                      }
                      alt={
                        image.alt ||
                        "Question image"
                      }
                      className="h-36 w-full bg-white object-contain"
                    />

                    <div className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-1 text-[9px] text-white">
                      {image.sizeKB
                        ? `${image.sizeKB} KB`
                        : "Uploaded"}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        removeQuestionImage(
                          index
                        )
                      }
                      className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-xs text-red-600 shadow-md hover:bg-red-50"
                    >
                      <FaTimes />
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        <p className="mt-3 text-[11px] text-gray-400">
          You can use bold, italic,
          underline, superscript,
          subscript, lists, images and
          mathematical equations.
        </p>
      </div>

      {/* =================================================
          QUESTION TYPE & ANSWER
      ================================================= */}

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">

        <SectionTitle
          number="3"
          title="Question Type & Answer"
          description="Choose how students will answer this question and configure the correct answer."
        />

        {/* QUESTION TYPE */}

        <div className="mb-5">
          <FormLabel required>
            Question Type
          </FormLabel>

          <div className="relative">
            <select
              value={
                activeQuestion?.questionType ||
                "MULTIPLE_CHOICE"
              }
              onChange={(
                event
              ) =>
                handleQuestionTypeChange(
                  event.target
                    .value
                )
              }
              className="h-11 w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 pr-10 text-sm text-gray-700 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
            >
              {QUESTION_TYPES.map(
                (type) => (
                  <option
                    key={
                      type.value
                    }
                    value={
                      type.value
                    }
                  >
                    {
                      type.label
                    }
                  </option>
                )
              )}
            </select>

            <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-gray-400" />
          </div>
        </div>

        {/* MULTIPLE CHOICE */}

        {activeQuestion
          ?.questionType ===
          "MULTIPLE_CHOICE" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(
              activeQuestion
                ?.options ||
              cloneOptions()
            ).map(
              (
                option,
                index
              ) => {
                const selected =
                  activeQuestion?.correctAnswer ===
                  option.label;

                return (
                  <div
                    key={
                      option.label
                    }
                    className={`rounded-xl border p-4 transition ${
                      selected
                        ? "border-green-200 bg-green-50"
                        : "border-gray-200 bg-white"
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                            selected
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {
                            option.label
                          }
                        </div>

                        <span className="text-xs font-bold text-gray-700">
                          Option{" "}
                          {
                            option.label
                          }
                        </span>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-600">
                        <input
                          type="radio"
                          name={`correctAnswer-${activeQuestionIndex}`}
                          checked={
                            selected
                          }
                          onChange={() =>
                            updateActiveQuestion(
                              "correctAnswer",
                              option.label
                            )
                          }
                          className="accent-green-600"
                        />

                        Correct
                      </label>
                    </div>

                    <textarea
                      value={
                        option.content ||
                        ""
                      }
                      onChange={(
                        event
                      ) =>
                        updateOption(
                          index,
                          "content",
                          event.target
                            .value
                        )
                      }
                      placeholder={`Enter option ${option.label}...`}
                      rows={3}
                      className="w-full resize-none rounded-lg border border-gray-200 bg-white px-3 py-3 text-sm text-gray-700 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
                    />

                    <div className="mt-3">
                      <input
                        ref={(
                          element
                        ) => {
                          optionImageInputRefs.current[
                            `${activeQuestionIndex}-${index}`
                          ] =
                            element;
                        }}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={(
                          event
                        ) =>
                          handleOptionImageSelected(
                            event,
                            index
                          )
                        }
                        className="hidden"
                      />

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            uploadingOptionImage ===
                            index
                          }
                          onClick={() =>
                            optionImageInputRefs.current[
                              `${activeQuestionIndex}-${index}`
                            ]?.click()
                          }
                          className="inline-flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-[10px] font-semibold text-gray-600 hover:border-red-200 hover:bg-red-50 hover:text-[#a90000] disabled:opacity-50"
                        >
                          {uploadingOptionImage ===
                          index ? (
                            <>
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-gray-300 border-t-[#a90000]" />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <FaImage />
                              Option Image
                            </>
                          )}
                        </button>
                        {(
  activeQuestion?.options?.[
    index
  ]?.imageUrl ||
  activeQuestion?.options?.[
    index
  ]?.image?.url
) && (
  <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
    <div className="flex items-start gap-3">
      <img
        src={
          activeQuestion
            ?.options?.[
            index
          ]?.imageUrl ||
          activeQuestion
            ?.options?.[
            index
          ]?.image?.url
        }
        alt={
          activeQuestion
            ?.options?.[
            index
          ]?.imageAlt ||
          activeQuestion
            ?.options?.[
            index
          ]?.image?.alt ||
          `Option ${
            activeQuestion
              ?.options?.[
              index
            ]?.label || ""
          }`
        }
        className="h-20 w-20 rounded-lg border border-gray-200 bg-white object-contain"
      />

      <div className="flex-1">
        <p className="text-[10px] font-semibold text-gray-700">
          Option Image
        </p>

        <p className="mt-1 text-[10px] text-gray-500">
          Image uploaded successfully.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          updateOption(
            index,
            "imageUrl",
            ""
          );

          updateOption(
            index,
            "imageAlt",
            ""
          );

          updateOption(
            index,
            "imageWidth",
            null
          );

          updateOption(
            index,
            "imageHeight",
            null
          );

          updateOption(
            index,
            "imageSize",
            null
          );

          updateOption(
            index,
            "image",
            null
          );
        }}
        className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-[#a90000]"
        title="Remove image"
      >
        <FaTimes />
      </button>
    </div>
  </div>
)}

                        {option.imageUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setRemoveConfirmation({
                                type: "optionImage",
                                questionIndex: activeQuestionIndex,
                                optionIndex: index,
                              });
                            }}
                            className="text-[10px] font-semibold text-red-500 hover:text-red-700"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      {option.imageUrl && (
                        <div className="mt-3 overflow-hidden rounded-lg border border-gray-200 bg-white">
                          <img
                            src={
                              option.imageUrl
                            }
                            alt={
                              option.imageAlt ||
                              `Option ${option.label}`
                            }
                            className="h-32 w-full object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}

        {/* TRUE FALSE */}

        {activeQuestion
          ?.questionType ===
          "TRUE_FALSE" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              "TRUE",
              "FALSE",
            ].map(
              (answer) => {
                const selected =
                  activeQuestion?.correctAnswer ===
                  answer;

                return (
                  <button
                    key={
                      answer
                    }
                    type="button"
                    onClick={() =>
                      updateActiveQuestion(
                        "correctAnswer",
                        answer
                      )
                    }
                    className={`flex min-h-[80px] items-center justify-between rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-green-200 bg-green-50"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    }`}
                  >
                    <span
                      className={`text-sm font-bold ${
                        selected
                          ? "text-green-700"
                          : "text-gray-700"
                      }`}
                    >
                      {answer ===
                      "TRUE"
                        ? "True"
                        : "False"}
                    </span>

                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        selected
                          ? "border-green-600 bg-green-600"
                          : "border-gray-300"
                      }`}
                    >
                      {selected && (
                        <span className="h-2 w-2 rounded-full bg-white" />
                      )}
                    </span>
                  </button>
                );
              }
            )}
          </div>
        )}

        {/* FILL IN THE GAP */}

        {activeQuestion
          ?.questionType ===
          "FILL_IN_THE_GAP" && (
          <div>
            <div className="rounded-xl bg-red-50 p-4">
              <p className="text-xs font-semibold text-[#8d0000]">
                Example
              </p>

              <p className="mt-2 text-sm text-gray-700">
                AI solves{" "}
                <span className="font-bold text-[#a90000]">
                  _____
                </span>
                .
              </p>

              <p className="mt-1 text-xs text-gray-500">
                Accepted answer:
                problems
              </p>
            </div>

            <div className="mt-4 space-y-3">
              {(
                activeQuestion
                  ?.acceptedAnswers ||
                [""]
              ).map(
                (
                  answer,
                  index
                ) => (
                  <div
                    key={
                      index
                    }
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={
                        answer
                      }
                      onChange={(
                        event
                      ) =>
                        updateAcceptedAnswer(
                          index,
                          event.target
                            .value
                        )
                      }
                      placeholder={`Accepted answer ${
                        index +
                        1
                      }`}
                      className="h-11 flex-1 rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-700 outline-none focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
                    />

                    {(
                      activeQuestion
                        ?.acceptedAnswers ||
                      []
                    ).length >
                      1 && (
                      <button
                        type="button"
                        onClick={() =>
                          removeAcceptedAnswer(
                            index
                          )
                        }
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 text-red-500 transition hover:bg-red-50"
                      >
                        <FaTimes />
                      </button>
                    )}
                  </div>
                )
              )}
            </div>

            <button
              type="button"
              onClick={
                addAcceptedAnswer
              }
              className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 px-4 text-xs font-semibold text-[#a90000] transition hover:bg-red-50"
            >
              <FaPlus />
              Add Accepted Answer
            </button>

            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <input
                type="checkbox"
                checked={Boolean(
                  activeQuestion?.caseSensitive
                )}
                onChange={(
                  event
                ) =>
                  updateActiveQuestion(
                    "caseSensitive",
                    event.target
                      .checked
                  )
                }
                className="h-4 w-4 accent-[#a90000]"
              />

              <div>
                <p className="text-xs font-semibold text-gray-700">
                  Case-sensitive
                  answer
                </p>

                <p className="mt-0.5 text-[10px] text-gray-400">
                  Leave unchecked so
                  Problems, problems
                  and PROBLEMS are
                  treated as the same
                  answer.
                </p>
              </div>
            </label>
          </div>
        )}
      </div>

      {/* =================================================
          EXPLANATION
      ================================================= */}

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <SectionTitle
          number="4"
          title="Explanation"
          description="Optional explanation that can be shown after the examination."
        />

        <textarea
          value={
            activeQuestion?.explanation ||
            ""
          }
          onChange={(
            event
          ) =>
            updateActiveQuestion(
              "explanation",
              event.target
                .value
            )
          }
          rows={4}
          placeholder="Explain the correct answer..."
          className="w-full resize-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
        />
      </div>

      {/* =================================================
          STATUS
      ================================================= */}

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <SectionTitle
          number="5"
          title="Question Status"
          description="Control whether this question is available for examination use."
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STATUS_OPTIONS.map(
            (item) => {
              const selected =
                activeQuestion?.status ===
                item.value;

              return (
                <button
                  key={
                    item.value
                  }
                  type="button"
                  onClick={() =>
                    updateActiveQuestion(
                      "status",
                      item.value
                    )
                  }
                  className={`rounded-xl border p-4 text-left transition ${
                    selected
                      ? "border-red-200 bg-red-50"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                  }`}
                >
                  <p
                    className={`text-sm font-bold ${
                      selected
                        ? "text-[#8d0000]"
                        : "text-gray-700"
                    }`}
                  >
                    {
                      item.label
                    }
                  </p>

                  <p className="mt-1 text-[11px] text-gray-400">
                    {item.value ===
                    "ACTIVE"
                      ? "Available for exams"
                      : item.value ===
                        "DRAFT"
                      ? "Still being prepared"
                      : "Not available"}
                  </p>
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* =================================================
          ADD ANOTHER QUESTION
      ================================================= */}

      {!question && (
        <button
          type="button"
          onClick={addQuestion}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-red-200 bg-red-50/50 py-5 text-xs font-bold text-[#a90000] transition hover:bg-red-50"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#a90000] text-white">
            <FaPlus />
          </span>

          Add Another Question
        </button>
      )}

      {/* =================================================
          ACTIONS
      ================================================= */}

      <div className="sticky bottom-0 z-20 -mx-4 border-t border-gray-200 bg-gray-50/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-[1600px] flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-700">
              {
                questions.length
              }{" "}
              {questions.length ===
              1
                ? "question"
                : "questions"}{" "}
              ready
            </p>

            <p className="mt-1 text-[10px] text-gray-400">
              General information
              applies to all{" "}
              {
                questions.length
              }{" "}
              questions.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={
                saving
              }
              onClick={() =>
                onClose
                  ? onClose()
                  : window.location.assign(
                      backUrl
                    )
              }
              className="h-11 rounded-xl border border-gray-200 bg-white px-6 text-sm font-semibold text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={
                saving
              }
              onClick={
                handleSave
              }
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#a90000] px-7 text-sm font-semibold text-white shadow-sm transition hover:bg-[#8d0000] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Saving...
                </>
              ) : (
                <>
                  <FaSave className="text-xs" />

                  {question
                    ? "Update Question"
                    : `Save ${questions.length} ${
                        questions.length ===
                        1
                          ? "Question"
                          : "Questions"
                      }`}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

{/* =====================================================
          EQUATION MODAL
      ====================================================== */}

      <EquationModal
        open={equationOpen}
        onClose={() => setEquationOpen(false)}
        onInsert={(latex) => {
          insertEquation(latex);
          setEquationOpen(false);
        }}
      />

      {/* REMOVE CONFIRMATION MODAL */}

      {removeConfirmation && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-confirmation-title"
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-xl text-[#a90000]">
              <FaExclamationCircle />
            </div>

            <h3
              id="remove-confirmation-title"
              className="text-center text-base font-bold text-gray-800"
            >
              Confirm Removal
            </h3>

            <p className="mt-2 text-center text-sm leading-6 text-gray-500">
              {removeConfirmation.type === "question"
                ? "Are you sure you want to remove Question " +
                  (removeConfirmation.questionIndex + 1) +
                  "? This action cannot be undone."
                : "Are you sure you want to remove this option image?"}
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setRemoveConfirmation(null)}
                className="flex-1 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmRemoval}
                className="flex-1 rounded-lg bg-[#a90000] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#800000]"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}