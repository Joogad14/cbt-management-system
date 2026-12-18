import mongoose from "mongoose";
import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Question from "@/models/Question";
import Subject from "@/models/Subject";
import ClassModel from "@/models/Class";
import { requireAdminPermission } from "@/lib/adminAuth";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

const VALID_QUESTION_TYPES = [
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "FILL_IN_THE_GAP",
  "SHORT_ANSWER",
  "ESSAY",
  "MATCHING",
  "MULTIPLE_RESPONSE",
];

const VALID_DIFFICULTIES = [
  "EASY",
  "MEDIUM",
  "HARD",
];

const VALID_STATUSES = [
  "DRAFT",
  "ACTIVE",
  "INACTIVE",
];

const MAX_IMAGE_SIZE = 500 * 1024;
const MAX_DOCX_SIZE = 500 * 1024;

function cleanString(value) {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
}

function isValidObjectId(value) {
  return /^[a-fA-F0-9]{24}$/.test(String(value || ""));
}

function normalizeAcceptedAnswers(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((answer) => cleanString(answer))
    .filter(Boolean);
}

function normalizeOptions(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((option) => ({
    label: cleanString(option?.label).toUpperCase(),
    content: cleanString(option?.content),
    contentType:
      cleanString(option?.contentType).toUpperCase() === "RICH_TEXT"
        ? "RICH_TEXT"
        : "TEXT",
    imageUrl: cleanString(option?.imageUrl),
    imageAlt: cleanString(option?.imageAlt),
  }));
}

function normalizeImages(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((image) => ({
      url: cleanString(image?.url),
      alt: cleanString(image?.alt),
      width:
        image?.width !== undefined && image?.width !== null
          ? Number(image.width)
          : null,
      height:
        image?.height !== undefined && image?.height !== null
          ? Number(image.height)
          : null,
      alignment: ["LEFT", "CENTER", "RIGHT"].includes(
        cleanString(image?.alignment).toUpperCase()
      )
        ? cleanString(image?.alignment).toUpperCase()
        : "LEFT",
    }))
    .filter((image) => image.url);
}

function normalizeClassIds(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return [
    ...new Set(
      value
        .map((id) => cleanString(id))
        .filter(Boolean)
    ),
  ];
}

function normalizeQuestionType(value) {
  return cleanString(value).toUpperCase();
}

function normalizeDifficulty(value) {
  return cleanString(value).toUpperCase();
}

function normalizeStatus(value) {
  return cleanString(value).toUpperCase();
}

function normalizeCategory(value) {
  return cleanString(value).toUpperCase();
}

function deriveLevelFromClassNames(classes = []) {
  if (!classes.length) {
    return "";
  }

  const levels = classes
    .map((item) => cleanString(item?.name).toUpperCase())
    .map((name) => {
      if (name.startsWith("JSS1")) return "JSS1";
      if (name.startsWith("JSS2")) return "JSS2";
      if (name.startsWith("JSS3")) return "JSS3";

      if (name.includes("S.S.S. 1") || name.includes("SSS1")) {
        return "SSS1";
      }

      if (name.includes("S.S.S. 2") || name.includes("SSS2")) {
        return "SSS2";
      }

      if (name.includes("S.S.S. 3") || name.includes("SSS3")) {
        return "SSS3";
      }

      return "";
    })
    .filter(Boolean);

  if (!levels.length) {
    return "";
  }

  const first = levels[0];

  if (levels.every((level) => level === first)) {
    return first;
  }

  return "MIXED";
}

function validateImageMetadata(images = [], options = []) {
  /*
   * The actual binary file-size check happens in the image-upload route.
   *
   * Here we only make sure the stored metadata is structurally valid.
   */

  const errors = [];

  images.forEach((image, index) => {
    if (!image?.url) {
      errors.push(`Question image ${index + 1} is missing a URL.`);
    }

    if (
      image?.width !== null &&
      image?.width !== undefined &&
      (!Number.isFinite(image.width) || image.width <= 0)
    ) {
      errors.push(`Question image ${index + 1} has an invalid width.`);
    }

    if (
      image?.height !== null &&
      image?.height !== undefined &&
      (!Number.isFinite(image.height) || image.height <= 0)
    ) {
      errors.push(`Question image ${index + 1} has an invalid height.`);
    }
  });

  options.forEach((option) => {
    if (option.imageUrl && !cleanString(option.imageUrl)) {
      errors.push(`Option ${option.label || ""} has an invalid image URL.`);
    }
  });

  return errors;
}

async function validateQuestionReferences({
  category,
  subjectId,
  classIds,
}) {
  const subject = await Subject.findOne({
    _id: subjectId,
    isActive: true,
  }).lean();

  if (!subject) {
    return {
      valid: false,
      message: "Selected subject was not found or is inactive.",
    };
  }

  if (subject.category !== category) {
    return {
      valid: false,
      message:
        "The selected subject does not belong to the selected question category.",
    };
  }

  const classes = await ClassModel.find({
    _id: { $in: classIds },
    isActive: true,
  }).lean();

  if (classes.length !== classIds.length) {
    return {
      valid: false,
      message:
        "One or more selected classes were not found or are inactive.",
    };
  }

  const wrongCategoryClass = classes.find(
    (classItem) => classItem.category !== category
  );

  if (wrongCategoryClass) {
    return {
      valid: false,
      message:
        "All selected classes must belong to the selected question category.",
    };
  }

  /*
   * If the subject has specific classes assigned to it,
   * every selected question class must be one of those classes.
   */
  if (Array.isArray(subject.classes) && subject.classes.length > 0) {
    const allowedClassIds = subject.classes.map((id) =>
      String(id)
    );

    const invalidClass = classIds.find(
      (classId) => !allowedClassIds.includes(String(classId))
    );

    if (invalidClass) {
      return {
        valid: false,
        message:
          "One or more selected classes are not assigned to this subject.",
      };
    }
  }

  return {
    valid: true,
    subject,
    classes,
  };
}

function validateQuestionContent({
  questionType,
  options,
  correctAnswer,
  acceptedAnswers,
}) {
  const errors = [];

  if (questionType === "MULTIPLE_CHOICE") {
    const labels = ["A", "B", "C", "D"];

    if (options.length !== 4) {
      errors.push(
        "Multiple Choice questions must contain exactly four options: A, B, C and D."
      );
    } else {
      for (const label of labels) {
        const option = options.find((item) => item.label === label);

        if (!option) {
          errors.push(`Option ${label} is missing.`);
          continue;
        }

        if (!option.content && !option.imageUrl) {
          errors.push(
            `Option ${label} must contain text or an image.`
          );
        }
      }

      if (!labels.includes(correctAnswer)) {
        errors.push(
          "The correct answer must be A, B, C or D."
        );
      }
    }
  }

  if (questionType === "TRUE_FALSE") {
    if (!["TRUE", "FALSE"].includes(correctAnswer)) {
      errors.push(
        "True/False questions must have TRUE or FALSE as the correct answer."
      );
    }
  }

  if (questionType === "FILL_IN_THE_GAP") {
    if (!acceptedAnswers.length) {
      errors.push(
        "Fill in the Gap questions must have at least one accepted answer."
      );
    }
  }

  return errors;
}

function buildQuestionPayload(body, adminId) {
  const category = normalizeCategory(body.category);
  const session = cleanString(body.session);
  const subject = cleanString(body.subject);
  const classes = normalizeClassIds(body.classes);
  const topic = cleanString(body.topic);
  const questionType = normalizeQuestionType(body.questionType);
  const difficulty = normalizeDifficulty(body.difficulty);
  const status = normalizeStatus(body.status);
  const content = cleanString(body.content);
  const contentFormat =
    cleanString(body.contentFormat).toUpperCase() || "RICH_TEXT";

  const options = normalizeOptions(body.options);
  const images = normalizeImages(body.images);

  const acceptedAnswers = normalizeAcceptedAnswers(
    body.acceptedAnswers
  );

  let correctAnswer = cleanString(body.correctAnswer).toUpperCase();

  if (questionType === "FILL_IN_THE_GAP") {
    correctAnswer = null;
  }

  const marks =
    body.marks === undefined ||
    body.marks === null ||
    body.marks === ""
      ? 1
      : Number(body.marks);

  const caseSensitive =
    body.caseSensitive === true ||
    body.caseSensitive === "true";

  const explanation = cleanString(body.explanation);

  return {
    category,
    session,
    subject,
    classes,
    level: cleanString(body.level),
    topic,
    questionType,
    difficulty,
    marks,
    content,
    contentFormat,
    options,
    images,
    acceptedAnswers,
    correctAnswer,
    caseSensitive,
    explanation,
    status,
    createdBy: adminId,
    createdByModel: "Admin",
  };
}

/* ============================================================
   GET
   ============================================================ */

export async function GET(request) {
  try {
    const authResult = await requireAdminPermission(
      request,
      "questions"
    );

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message,
        },
        { status: authResult.status || 401 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);

    const category = normalizeCategory(
      searchParams.get("category")
    );

    const session = cleanString(
      searchParams.get("session")
    );

    const subject = cleanString(
      searchParams.get("subject")
    );

    const classId = cleanString(
      searchParams.get("classId")
    );

    const level = cleanString(
      searchParams.get("level")
    );

    const questionType = normalizeQuestionType(
      searchParams.get("questionType")
    );

    const difficulty = normalizeDifficulty(
      searchParams.get("difficulty")
    );

    const status = normalizeStatus(
      searchParams.get("status")
    );

    const search = cleanString(
      searchParams.get("search")
    );

    const filter = {};

    if (category && VALID_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (session) {
      filter.session = session;
    }

    if (subject && isValidObjectId(subject)) {
      filter.subject = subject;
    }

    if (classId && isValidObjectId(classId)) {
      filter.classes = classId;
    }

    if (level) {
      filter.level = level;
    }

    if (
      questionType &&
      VALID_QUESTION_TYPES.includes(questionType)
    ) {
      filter.questionType = questionType;
    }

    if (
      difficulty &&
      VALID_DIFFICULTIES.includes(difficulty)
    ) {
      filter.difficulty = difficulty;
    }

    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (search) {
      filter.$or = [
        { content: { $regex: search, $options: "i" } },
        { topic: { $regex: search, $options: "i" } },
        { session: { $regex: search, $options: "i" } },
        {
          "options.content": {
            $regex: search,
            $options: "i",
          },
        },
        {
          explanation: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    const questions = await Question.find(filter)
      .populate("subject", "name code category")
      .populate("classes", "name code category")
      .sort({ createdAt: -1 })
      .lean();

    const statsFilter = {};

    if (category && VALID_CATEGORIES.includes(category)) {
      statsFilter.category = category;
    }

    const [
      totalQuestions,
      activeQuestions,
      draftQuestions,
      inactiveQuestions,
    ] = await Promise.all([
      Question.countDocuments(statsFilter),
      Question.countDocuments({
        ...statsFilter,
        status: "ACTIVE",
      }),
      Question.countDocuments({
        ...statsFilter,
        status: "DRAFT",
      }),
      Question.countDocuments({
        ...statsFilter,
        status: "INACTIVE",
      }),
    ]);

    const subjectFilter = {
      isActive: true,
    };

    const classFilter = {
      isActive: true,
    };

    if (category && VALID_CATEGORIES.includes(category)) {
      subjectFilter.category = category;
      classFilter.category = category;
    }

    const [subjects, classes] = await Promise.all([
      Subject.find(subjectFilter)
        .select("_id name code category classes isActive")
        .sort({ name: 1 })
        .lean(),

      ClassModel.find(classFilter)
        .select("_id name code category isActive")
        .sort({ name: 1 })
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      questions,
      stats: {
        totalQuestions,
        activeQuestions,
        draftQuestions,
        inactiveQuestions,
      },
      subjects,
      classes,
      limits: {
        maxImageSize: MAX_IMAGE_SIZE,
        maxImageSizeKB: 500,
        maxDocxSize: MAX_DOCX_SIZE,
        maxDocxSizeKB: 500,
      },
    });
  } catch (error) {
    console.error("GET QUESTIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to load questions at the moment.",
      },
      { status: 500 }
    );
  }
}

/* ============================================================
   POST
   ============================================================ */

export async function POST(request) {
  try {
    const authResult = await requireAdminPermission(
      request,
      "questions"
    );
    

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message,
        },
        {
          status: authResult.status || 401,
        }
      );
    }

    const admin = authResult.admin;
    const body = await request.json();

    /* =====================================================
       NORMALIZE INCOMING QUESTIONS
    ===================================================== */

    const incomingQuestions = Array.isArray(body)
      ? body
      : Array.isArray(body.questions)
      ? body.questions
      : [body];

    if (!incomingQuestions.length) {
      return NextResponse.json(
        {
          success: false,
          message: "At least one question is required.",
        },
        { status: 400 }
      );
    }

    if (incomingQuestions.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You can save a maximum of 500 questions at once.",
        },
        { status: 400 }
      );
    }

    const createdQuestions = [];
    const errors = [];

    /* =====================================================
       PROCESS EACH QUESTION
    ===================================================== */

    for (
      let index = 0;
      index < incomingQuestions.length;
      index++
    ) {
      const question = incomingQuestions[index];

      try {
        /* =================================================
           BASIC VALIDATION
        ================================================= */

        if (!question.category) {
          throw new Error(
            "Question category is required."
          );
        }

        if (
          ![
            "SCHOOL_STUDENTS",
            "COMMON_ENTRANCE",
          ].includes(question.category)
        ) {
          throw new Error(
            "Invalid question category."
          );
        }

        if (
          typeof question.session !== "string" ||
          !question.session.trim()
        ) {
          throw new Error(
            "Academic session is required."
          );
        }

        if (!question.subject) {
          throw new Error(
            "Subject is required."
          );
        }

        if (
          !Array.isArray(question.classes) ||
          question.classes.length === 0
        ) {
          throw new Error(
            "At least one class must be selected."
          );
        }

        /* =================================================
           QUESTION CONTENT

           IMPORTANT:
           DO NOT MODIFY question.content.

           This preserves:
           - Rich text
           - HTML
           - LaTeX
           - Mathematical equations
        ================================================= */

        if (
          typeof question.content !== "string" ||
          !question.content.trim()
        ) {
          throw new Error(
            "Question content is required."
          );
        }

        /* =================================================
           QUESTION TYPE
        ================================================= */

        const validTypes = [
          "MULTIPLE_CHOICE",
          "TRUE_FALSE",
          "FILL_IN_THE_GAP",
        ];

        if (
          !validTypes.includes(
            question.questionType
          )
        ) {
          throw new Error(
            "Invalid question type."
          );
        }

        /*
         * Frontend:
         * FILL_IN_THE_GAP
         *
         * Database:
         * FILL_GAP
         */
        const databaseQuestionType =
          question.questionType ===
          "FILL_IN_THE_GAP"
            ? "FILL_GAP"
            : question.questionType;

        /* =================================================
           DIFFICULTY
        ================================================= */

        const validDifficulties = [
          "EASY",
          "MEDIUM",
          "HARD",
        ];

        if (
          !validDifficulties.includes(
            question.difficulty
          )
        ) {
          throw new Error(
            "Invalid difficulty."
          );
        }

        /* =================================================
           MARKS
        ================================================= */

        const marks = Number(
          question.marks
        );

        if (
          !Number.isFinite(marks) ||
          marks < 1
        ) {
          throw new Error(
            "Marks must be at least 1."
          );
        }

        /* =================================================
           SUBJECT VALIDATION
        ================================================= */

        if (
          !mongoose.Types.ObjectId.isValid(
            question.subject
          )
        ) {
          throw new Error(
            "Invalid subject."
          );
        }

        const subject =
          await Subject.findOne({
            _id: question.subject,
            category: question.category,
            isActive: true,
          });

        if (!subject) {
          throw new Error(
            "Selected subject does not belong to the selected category."
          );
        }

        /* =================================================
           CLASS VALIDATION
        ================================================= */

        const classIds = [
          ...new Set(
            question.classes.map(
              (id) => String(id)
            )
          ),
        ];

        const validObjectIds =
          classIds.every((id) =>
            mongoose.Types.ObjectId.isValid(
              id
            )
          );

        if (!validObjectIds) {
          throw new Error(
            "One or more selected classes are invalid."
          );
        }

        const classes =
          await ClassModel.find({
            _id: {
              $in: classIds,
            },
            category:
              question.category,
            isActive: true,
          });

        if (
          classes.length !==
          classIds.length
        ) {
          throw new Error(
            "One or more selected classes do not belong to the selected category."
          );
        }

        /* =================================================
           CORRECT ANSWER
        ================================================= */

        let correctAnswer =
          typeof question.correctAnswer ===
          "string"
            ? question.correctAnswer.trim()
            : "";

        /* =================================================
           ACCEPTED ANSWERS
        ================================================= */

        let acceptedAnswers =
          Array.isArray(
            question.acceptedAnswers
          )
            ? question.acceptedAnswers
                .map((answer) =>
                  String(answer).trim()
                )
                .filter(Boolean)
            : [];

        /* =================================================
           MULTIPLE CHOICE
        ================================================= */

        let normalizedOptions = [];

        if (
          question.questionType ===
          "MULTIPLE_CHOICE"
        ) {
          if (
            ![
              "A",
              "B",
              "C",
              "D",
            ].includes(correctAnswer)
          ) {
            throw new Error(
              "Multiple choice questions require a correct answer from A, B, C or D."
            );
          }

          if (
            !Array.isArray(
              question.options
            ) ||
            question.options.length !== 4
          ) {
            throw new Error(
              "Multiple choice questions require four options."
            );
          }

          const expectedLabels = [
            "A",
            "B",
            "C",
            "D",
          ];

          /* =============================================
             PROCESS OPTIONS
          ============================================= */

          for (
            let optionIndex = 0;
            optionIndex <
            question.options.length;
            optionIndex++
          ) {
            const option =
              question.options[
                optionIndex
              ];

            const expectedLabel =
              expectedLabels[
                optionIndex
              ];

            if (
              option.label !==
              expectedLabel
            ) {
              throw new Error(
                "Multiple choice options must be ordered A, B, C and D."
              );
            }

            const hasOptionText =
  typeof option.content === "string" &&
  option.content.trim().length > 0;

const hasOptionImage =
  (
    option.image &&
    typeof option.image === "object" &&
    option.image.url
  ) ||
  (
    typeof option.imageUrl === "string" &&
    option.imageUrl.trim()
  );

if (
  !hasOptionText &&
  !hasOptionImage
) {
  throw new Error(
    `Option ${expectedLabel} must contain text or an image.`
  );
}

            /* =========================================
               OPTION IMAGE
            ========================================= */

            let normalizedOptionImage =
              null;

            /*
             * FORMAT 1:
             *
             * option.image = {
             *   url,
             *   alt,
             *   width,
             *   height,
             *   alignment,
             *   size
             * }
             */

            if (
              option.image &&
              typeof option.image ===
                "object" &&
              option.image.url
            ) {
              const imageWidth =
                Number(
                  option.image.width
                );

              const imageHeight =
                Number(
                  option.image.height
                );

              const imageSize =
                Number(
                  option.image.size
                );

              normalizedOptionImage = {
                url: String(
                  option.image.url
                ).trim(),

                alt: option.image.alt
                  ? String(
                      option.image.alt
                    ).trim()
                  : "",

                width:
                  Number.isFinite(
                    imageWidth
                  ) &&
                  imageWidth > 0
                    ? imageWidth
                    : null,

                height:
                  Number.isFinite(
                    imageHeight
                  ) &&
                  imageHeight > 0
                    ? imageHeight
                    : null,

                alignment:
                  [
                    "LEFT",
                    "CENTER",
                    "RIGHT",
                  ].includes(
                    String(
                      option.image
                        .alignment ||
                        ""
                    ).toUpperCase()
                  )
                    ? String(
                        option.image
                          .alignment ||
                          ""
                      ).toUpperCase()
                    : "LEFT",

                size:
                  Number.isFinite(
                    imageSize
                  ) &&
                  imageSize > 0
                    ? imageSize
                    : null,
              };
            }

            /*
             * FORMAT 2:
             *
             * Current frontend:
             *
             * imageUrl
             * imageAlt
             * imageWidth
             * imageHeight
             * imageAlignment
             * imageSize
             */

            else if (
              option.imageUrl
            ) {
              const imageWidth =
                Number(
                  option.imageWidth
                );

              const imageHeight =
                Number(
                  option.imageHeight
                );

              const imageSize =
                Number(
                  option.imageSize
                );

              normalizedOptionImage = {
                url: String(
                  option.imageUrl
                ).trim(),

                alt: option.imageAlt
                  ? String(
                      option.imageAlt
                    ).trim()
                  : "",

                width:
                  Number.isFinite(
                    imageWidth
                  ) &&
                  imageWidth > 0
                    ? imageWidth
                    : null,

                height:
                  Number.isFinite(
                    imageHeight
                  ) &&
                  imageHeight > 0
                    ? imageHeight
                    : null,

                alignment:
                  [
                    "LEFT",
                    "CENTER",
                    "RIGHT",
                  ].includes(
                    String(
                      option.imageAlignment ||
                        ""
                    ).toUpperCase()
                  )
                    ? String(
                        option.imageAlignment ||
                          ""
                      ).toUpperCase()
                    : "LEFT",

                size:
                  Number.isFinite(
                    imageSize
                  ) &&
                  imageSize > 0
                    ? imageSize
                    : null,
              };
            }

            /* =========================================
               SAVE NORMALIZED OPTION
               
               IMPORTANT:
               option.content is passed through
               untouched so equations remain intact.
            ========================================= */

            normalizedOptions.push({
              label:
                option.label,

              content:
                option.content,

              image:
                normalizedOptionImage,
            });
          }
        }

        /* =================================================
           TRUE / FALSE
        ================================================= */

        if (
          question.questionType ===
          "TRUE_FALSE"
        ) {
          if (
            ![
              "TRUE",
              "FALSE",
            ].includes(correctAnswer)
          ) {
            throw new Error(
              "True/False questions require TRUE or FALSE as the answer."
            );
          }
        }

        /* =================================================
           FILL IN THE GAP
        ================================================= */

        if (
          question.questionType ===
          "FILL_IN_THE_GAP"
        ) {
          /*
           * If acceptedAnswers is empty
           * but correctAnswer exists,
           * use correctAnswer as the first
           * accepted answer.
           */

          if (
            !acceptedAnswers.length &&
            correctAnswer
          ) {
            acceptedAnswers = [
              correctAnswer,
            ];
          }

          if (
            !acceptedAnswers.length
          ) {
            throw new Error(
              "Fill-in-the-gap questions require at least one accepted answer."
            );
          }

          /*
           * Keep correctAnswer synchronized
           * with the first accepted answer.
           */

          correctAnswer =
            acceptedAnswers[0];
        }

        /* =================================================
           QUESTION IMAGES
        ================================================= */

        const normalizedImages = [];

        if (
          Array.isArray(
            question.images
          )
        ) {
          for (
            const image of question.images
          ) {
            const imageSize =
              Number(
                image?.size
              );

            const imageSizeKB =
              Number(
                image?.sizeKB
              );

            let size = null;

            if (
              Number.isFinite(
                imageSize
              ) &&
              imageSize > 0
            ) {
              size = imageSize;
            } else if (
              Number.isFinite(
                imageSizeKB
              ) &&
              imageSizeKB > 0
            ) {
              size =
                imageSizeKB *
                1024;
            }

            const imageWidth =
              Number(
                image?.width
              );

            const imageHeight =
              Number(
                image?.height
              );

            normalizedImages.push({
              url: String(
                image?.url || ""
              ).trim(),

              alt: image?.alt
                ? String(
                    image.alt
                  ).trim()
                : "",

              width:
                Number.isFinite(
                  imageWidth
                ) &&
                imageWidth > 0
                  ? imageWidth
                  : null,

              height:
                Number.isFinite(
                  imageHeight
                ) &&
                imageHeight > 0
                  ? imageHeight
                  : null,

              alignment:
                [
                  "LEFT",
                  "CENTER",
                  "RIGHT",
                ].includes(
                  String(
                    image?.alignment ||
                      ""
                  ).toUpperCase()
                )
                  ? String(
                      image?.alignment ||
                        ""
                    ).toUpperCase()
                  : "LEFT",

              size,
            });
          }
        }

        /* =================================================
           VALIDATE QUESTION IMAGES
        ================================================= */

        for (
          const image of normalizedImages
        ) {
          if (!image.url) {
            throw new Error(
              "Every question image must have a URL."
            );
          }

          if (
            image.size !== null &&
            image.size >
              MAX_IMAGE_SIZE
          ) {
            throw new Error(
              `Image "${image.alt || "uploaded image"}" exceeds the 500 KB limit.`
            );
          }
        }

        /* =================================================
           STATUS
        ================================================= */

        const validStatuses = [
          "DRAFT",
          "ACTIVE",
          "INACTIVE",
        ];

        const status =
          question.status ||
          "DRAFT";

        if (
          !validStatuses.includes(
            status
          )
        ) {
          throw new Error(
            "Invalid question status."
          );
        }

        /* =================================================
           CREATE QUESTION

           IMPORTANT:

           question.content is passed through
           WITHOUT modification.

           Equations / LaTeX are NOT:
           - converted
           - parsed
           - escaped
           - decoded
           - rewritten
        ================================================= */

        const createdQuestion =
          await Question.create({
            category:
              question.category,

            session:
              question.session.trim(),

            subject:
              question.subject,

            classes:
              classIds,

            level:
              question.level
                ?.trim() || "",

            topic:
              question.topic
                ?.trim() || "",

            /*
             * Uses database-compatible
             * question type.
             */
            questionType:
              databaseQuestionType,

            difficulty:
              question.difficulty,

            marks,

            /*
             * DO NOT MODIFY.
             *
             * This preserves the exact
             * rich-text/equation content.
             */
            content:
              question.content,

            contentFormat:
              "RICH_TEXT",

            images:
              normalizedImages,

            options:
              question.questionType ===
              "MULTIPLE_CHOICE"
                ? normalizedOptions
                : [],

            correctAnswer,

            acceptedAnswers,

            caseSensitive:
              question.caseSensitive ===
                true ||
              question.caseSensitive ===
                "true",

            explanation:
              typeof question.explanation ===
              "string"
                ? question.explanation
                : "",

            status,

            source:
              question.source ===
              "DOCX"
                ? "DOCX"
                : "MANUAL",

            importInfo:
              question.importInfo &&
              typeof question.importInfo ===
                "object"
                ? {
                    fileName:
                      question
                        .importInfo
                        .fileName ||
                      "",

                    fileSize:
                      Number.isFinite(
                        Number(
                          question
                            .importInfo
                            .fileSize
                        )
                      )
                        ? Number(
                            question
                              .importInfo
                              .fileSize
                          )
                        : null,

                    importBatchId:
                      question
                        .importInfo
                        .importBatchId ||
                      "",
                  }
                : undefined,

            createdBy:
              admin._id,

            updatedBy:
              admin._id,
          });

        createdQuestions.push(
          createdQuestion
        );
      } catch (questionError) {
        errors.push({
          index: index + 1,

          message:
            questionError.message ||
            `Question ${
              index + 1
            } could not be saved.`,
        });
      }
    }

    /* =====================================================
       NOTHING SAVED
    ===================================================== */

    if (
      !createdQuestions.length
    ) {
      return NextResponse.json(
        {
          success: false,

          message:
            "No questions were saved.",

          errors,
        },
        {
          status: 400,
        }
      );
    }

    /* =====================================================
       SUCCESS
    ===================================================== */

    return NextResponse.json(
      {
        success: true,

        message:
          errors.length > 0
            ? `${createdQuestions.length} question(s) saved successfully. Some questions could not be saved.`
            : `${createdQuestions.length} question(s) saved successfully.`,

        questions:
          createdQuestions,

        count:
          createdQuestions.length,

        errors,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error(
      "Bulk question creation error:",
      error
    );

    return NextResponse.json(
      {
        success: false,

        message:
          error.message ||
          "Failed to save questions.",
      },
      {
        status: 500,
      }
    );
  }
}


/* ============================================================
   PUT — UPDATE AN EXISTING QUESTION
   ============================================================ */
export async function PUT(request) {
  try {
    const authResult = await requireAdminPermission(
      request,
      "questions"
    );

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message || "Unauthorized.",
        },
        { status: authResult.status || 401 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const questionId = cleanString(searchParams.get("id"));

    if (!mongoose.Types.ObjectId.isValid(questionId)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid question ID is required.",
        },
        { status: 400 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "The submitted question data is invalid.",
        },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid question data.",
        },
        { status: 400 }
      );
    }

    const question = await Question.findById(questionId);

    if (!question) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found.",
        },
        { status: 404 }
      );
    }

    const category = normalizeCategory(body.category);

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid question category.",
        },
        { status: 400 }
      );
    }

    if (category !== question.category) {
      return NextResponse.json(
        {
          success: false,
          message: "The question category cannot be changed here.",
        },
        { status: 400 }
      );
    }

    const session = cleanString(body.session);
    const subjectId = cleanString(body.subject);
    const classes = normalizeClassIds(body.classes);
    const level = cleanString(body.level).toUpperCase();
    const topic = cleanString(body.topic);
    const submittedType = normalizeQuestionType(body.questionType);
    const difficulty = normalizeDifficulty(body.difficulty);
    const status = normalizeStatus(body.status);
    const content = typeof body.content === "string" ? body.content : "";
    const marks = Number(body.marks);

    const questionType =
      submittedType === "FILL_IN_THE_GAP"
        ? "FILL_GAP"
        : submittedType;

    if (!session) {
      return NextResponse.json(
        { success: false, message: "Session is required." },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      return NextResponse.json(
        { success: false, message: "Select a valid subject." },
        { status: 400 }
      );
    }

    if (!classes.length || classes.some(
      (id) => !mongoose.Types.ObjectId.isValid(id)
    )) {
      return NextResponse.json(
        { success: false, message: "Select at least one valid class." },
        { status: 400 }
      );
    }

    if (!VALID_QUESTION_TYPES.includes(submittedType)) {
      return NextResponse.json(
        { success: false, message: "Invalid question type." },
        { status: 400 }
      );
    }

    if (!VALID_DIFFICULTIES.includes(difficulty)) {
      return NextResponse.json(
        { success: false, message: "Invalid question difficulty." },
        { status: 400 }
      );
    }

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid question status." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(marks) || marks < 1) {
      return NextResponse.json(
        { success: false, message: "Marks must be at least 1." },
        { status: 400 }
      );
    }

    if (!content.trim() && !content.includes("<img")) {
      return NextResponse.json(
        { success: false, message: "Question content is required." },
        { status: 400 }
      );
    }

    const references = await validateQuestionReferences({
      category,
      subjectId,
      classIds: classes,
    });

    if (!references.valid) {
      return NextResponse.json(
        {
          success: false,
          message: references.message || "Invalid subject or class selection.",
        },
        { status: 400 }
      );
    }

    /*
     * Preserve question image metadata.
     */
    const images = Array.isArray(body.images)
      ? body.images
          .filter((image) => image && cleanString(image.url))
          .map((image) => ({
            url: cleanString(image.url),
            alt: cleanString(image.alt),
            width: Number.isFinite(Number(image.width))
              ? Number(image.width)
              : null,
            height: Number.isFinite(Number(image.height))
              ? Number(image.height)
              : null,
            alignment: ["LEFT", "CENTER", "RIGHT"].includes(image.alignment)
              ? image.alignment
              : "CENTER",
            size: Number.isFinite(Number(image.size))
              ? Number(image.size)
              : null,
          }))
      : [];

    /*
     * Preserve option image metadata in the same nested shape
     * used when questions are created.
     */
    const options = Array.isArray(body.options)
      ? body.options.map((option, index) => {
          const imageSource = option?.image || {};
          const imageUrl = cleanString(
            imageSource.url || option?.imageUrl
          );

          const image = imageUrl
            ? {
                url: imageUrl,
                alt: cleanString(
                  imageSource.alt || option?.imageAlt
                ),
                width: Number.isFinite(Number(imageSource.width))
                  ? Number(imageSource.width)
                  : null,
                height: Number.isFinite(Number(imageSource.height))
                  ? Number(imageSource.height)
                  : null,
                alignment: ["LEFT", "CENTER", "RIGHT"].includes(
                  imageSource.alignment
                )
                  ? imageSource.alignment
                  : "CENTER",
                size: Number.isFinite(Number(imageSource.size))
                  ? Number(imageSource.size)
                  : null,
              }
            : undefined;

          return {
            label: cleanString(option?.label) ||
              String.fromCharCode(65 + index),
            content: typeof option?.content === "string"
              ? option.content
              : "",
            ...(image ? { image } : {}),
          };
        })
      : [];

    const acceptedAnswers = normalizeAcceptedAnswers(
      body.acceptedAnswers
    );

    const correctAnswer =
      questionType === "FILL_GAP"
        ? null
        : cleanString(body.correctAnswer).toUpperCase();

    if (
      submittedType === "MULTIPLE_CHOICE" &&
      (
        !["A", "B", "C", "D"].includes(correctAnswer) ||
        options.length < 2 ||
        options.some(
          (option) => !option.content.trim() && !option.image?.url
        )
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Complete the answer options and select the correct answer.",
        },
        { status: 400 }
      );
    }

    if (
      submittedType === "TRUE_FALSE" &&
      !["TRUE", "FALSE"].includes(correctAnswer)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Select True or False as the correct answer.",
        },
        { status: 400 }
      );
    }

    const imageErrors = validateImageMetadata(images, options);

    if (imageErrors?.length) {
      return NextResponse.json(
        {
          success: false,
          message: imageErrors.join(" "),
        },
        { status: 400 }
      );
    }

    const admin = authResult.admin;

    question.session = session;
    question.subject = subjectId;
    question.classes = classes;
    question.level = level;
    question.topic = topic;
    question.questionType = questionType;
    question.difficulty = difficulty;
    question.marks = marks;
    question.content = content;
    question.contentFormat = "RICH_TEXT";
    question.options =
      submittedType === "MULTIPLE_CHOICE" ? options : [];
    question.images = images;
    question.correctAnswer = correctAnswer;
    question.acceptedAnswers = acceptedAnswers;
    question.caseSensitive =
      body.caseSensitive === true ||
      body.caseSensitive === "true";
    question.explanation =
      typeof body.explanation === "string"
        ? body.explanation
        : "";
    question.status = status;

    if (admin?._id) {
      question.updatedBy = admin._id;
    }

    await question.save();

    return NextResponse.json({
      success: true,
      message: "Question updated successfully.",
      question,
    });
  } catch (error) {
    console.error("UPDATE QUESTION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Unable to update the question.",
      },
      { status: 500 }
    );
  }
}

/* ============================================================
   DELETE — DELETE A SINGLE QUESTION
   Supports SCHOOL_STUDENTS and COMMON_ENTRANCE
   ============================================================ */

export async function DELETE(request) {
  try {
    // 1. Verify admin permission
    const authResult = await requireAdminPermission(
      request,
      "questions"
    );

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message || "Unauthorized.",
        },
        { status: authResult.status || 401 }
      );
    }

    // 2. Connect to MongoDB
    await connectDB();

    // 3. Read and validate the question ID
    const { searchParams } = new URL(request.url);
    const questionId = cleanString(searchParams.get("id"));

    if (!isValidObjectId(questionId)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid question ID is required.",
        },
        { status: 400 }
      );
    }

    // 4. Find the selected question
    const question = await Question.findById(questionId);

    if (!question) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found. It may already have been deleted.",
        },
        { status: 404 }
      );
    }

    // 5. Delete only the selected question
    await Question.deleteOne({ _id: question._id });

    return NextResponse.json({
      success: true,
      message: "Question deleted successfully.",
      questionId: String(question._id),
      category: question.category,
    });
  } catch (error) {
    console.error("DELETE QUESTION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to delete the question at the moment.",
      },
      { status: 500 }
    );
  }
}
