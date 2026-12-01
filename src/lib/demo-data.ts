import { prisma } from "./prisma";
import { hashPassword } from "./auth";

export const DEMO_USER_EMAIL = "alex.student@prepai.edu";
export const DEMO_USER_PASSWORD = "password123";

export async function seedDemoData(targetUserId?: string) {
  // 1. Ensure user exists
  let userId = targetUserId;
  if (!userId) {
    const existing = await prisma.user.findUnique({
      where: { email: DEMO_USER_EMAIL },
    });

    if (existing) {
      userId = existing.id;
    } else {
      const hashedPassword = await hashPassword(DEMO_USER_PASSWORD);
      const user = await prisma.user.create({
        data: {
          name: "Alex Mercer",
          email: DEMO_USER_EMAIL,
          passwordHash: hashedPassword,
          studyHours: 2.5,
        },
      });
      userId = user.id;
    }
  }

  // Clear existing subjects for this demo user to ensure clean realistic state
  await prisma.subject.deleteMany({
    where: { userId },
  });

  // Calculate realistic exam dates: 12 days and 24 days in the future
  const now = new Date();
  const examDateDS = new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000);
  const examDateDBMS = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000);
  const examDateCN = new Date(now.getTime() + 28 * 24 * 60 * 60 * 1000);

  // ---------------------------------------------------------
  // SUBJECT 1: Data Structures & Algorithms
  // ---------------------------------------------------------
  const dsSubject = await prisma.subject.create({
    data: {
      userId,
      name: "Data Structures & Algorithms",
      description: "Core computer science curriculum covering linear and non-linear data structures, complexity, and algorithmic paradigms.",
      examDate: examDateDS,
      dailyStudyMinutes: 75,
      targetScore: 90,
      units: {
        create: [
          {
            name: "Unit 1 – Introduction & Complexity",
            order: 1,
            topics: {
              create: [
                { name: "Asymptotic Notation (Big-O, Omega, Theta)", order: 1 },
                { name: "Space-Time Tradeoffs", order: 2 },
              ],
            },
          },
          {
            name: "Unit 2 – Arrays and Linked Lists",
            order: 2,
            topics: {
              create: [
                { name: "Dynamic Arrays & Amortized Analysis", order: 1 },
                { name: "Singly and Doubly Linked Lists", order: 2 },
                { name: "Circular Linked Lists & Two-Pointer Techniques", order: 3 },
              ],
            },
          },
          {
            name: "Unit 3 – Stacks and Queues",
            order: 3,
            topics: {
              create: [
                { name: "Stack Applications (Expression Parsing, Monotonic)", order: 1 },
                { name: "Circular Queues & Deque Implementation", order: 2 },
              ],
            },
          },
          {
            name: "Unit 4 – Trees & Binary Search Trees",
            order: 4,
            topics: {
              create: [
                { name: "Binary Tree Traversals (Inorder, Preorder, Postorder)", order: 1 },
                { name: "Binary Search Tree Operations & BST Properties", order: 2 },
                { name: "Self-Balancing Trees (AVL Trees & Rotations)", order: 3 },
              ],
            },
          },
          {
            name: "Unit 5 – Graphs",
            order: 5,
            topics: {
              create: [
                { name: "Graph Representations (Adjacency Matrix & List)", order: 1 },
                { name: "Graph Traversals (BFS and DFS)", order: 2 },
                { name: "Shortest Paths (Dijkstra's Algorithm)", order: 3 },
              ],
            },
          },
        ],
      },
    },
    include: {
      units: {
        include: {
          topics: true,
        },
      },
    },
  });

  // ---------------------------------------------------------
  // SUBJECT 2: Database Management Systems (DBMS)
  // ---------------------------------------------------------
  const dbmsSubject = await prisma.subject.create({
    data: {
      userId,
      name: "Database Management Systems",
      description: "Relational database concepts, SQL queries, relational algebra, schema normalization, and transaction ACID properties.",
      examDate: examDateDBMS,
      dailyStudyMinutes: 60,
      targetScore: 85,
      units: {
        create: [
          {
            name: "Unit 1 – Relational Data Model & SQL",
            order: 1,
            topics: {
              create: [
                { name: "SQL Queries & Aggregations", order: 1 },
                { name: "Relational Algebra Operations", order: 2 },
              ],
            },
          },
          {
            name: "Unit 2 – Schema Normalization",
            order: 2,
            topics: {
              create: [
                { name: "Functional Dependencies & Armstrong Axioms", order: 1 },
                { name: "Normalization (1NF, 2NF, 3NF, and BCNF)", order: 2 },
              ],
            },
          },
          {
            name: "Unit 3 – Transactions & Concurrency",
            order: 3,
            topics: {
              create: [
                { name: "ACID Properties & Serializability", order: 1 },
                { name: "Two-Phase Locking (2PL) & Deadlocks", order: 2 },
              ],
            },
          },
        ],
      },
    },
    include: {
      units: {
        include: {
          topics: true,
        },
      },
    },
  });

  // ---------------------------------------------------------
  // SUBJECT 3: Computer Networks
  // ---------------------------------------------------------
  const cnSubject = await prisma.subject.create({
    data: {
      userId,
      name: "Computer Networks",
      description: "Layered network models, TCP/IP protocol suite, IP subnetting, routing algorithms, and transport protocols.",
      examDate: examDateCN,
      dailyStudyMinutes: 45,
      targetScore: 80,
      units: {
        create: [
          {
            name: "Unit 1 – Network Fundamentals",
            order: 1,
            topics: {
              create: [
                { name: "OSI 7-Layer Architecture", order: 1 },
                { name: "TCP/IP Protocol Suite", order: 2 },
              ],
            },
          },
          {
            name: "Unit 2 – Transport & Network Layer",
            order: 2,
            topics: {
              create: [
                { name: "IP Addressing & CIDR Subnetting", order: 1 },
                { name: "TCP Flow & Congestion Control", order: 2 },
              ],
            },
          },
        ],
      },
    },
    include: {
      units: {
        include: {
          topics: true,
        },
      },
    },
  });

  // Helper topic lookups
  const dsTopics = dsSubject.units.flatMap((u) => u.topics);
  const dbmsTopics = dbmsSubject.units.flatMap((u) => u.topics);
  const cnTopics = cnSubject.units.flatMap((u) => u.topics);

  const arrayTopic = dsTopics.find((t) => t.name.includes("Dynamic Arrays"))!;
  const treeTopic = dsTopics.find((t) => t.name.includes("Binary Search Tree"))!;
  const graphTopic = dsTopics.find((t) => t.name.includes("Graph Traversals"))!;
  const sqlTopic = dbmsTopics.find((t) => t.name.includes("SQL"))!;
  const normTopic = dbmsTopics.find((t) => t.name.includes("Normalization"))!;
  const tcpTopic = cnTopics.find((t) => t.name.includes("TCP/IP Protocol"))!;

  // ---------------------------------------------------------
  // 3. Upload Sample Study Materials
  // ---------------------------------------------------------
  const mat1 = await prisma.studyMaterial.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      topicId: normTopic.id,
      filename: "DBMS_Unit2_Normalization_Guide.pdf",
      fileType: "application/pdf",
      extractedText: `DATABASE NORMALIZATION SUMMARY
Normalization is the systematic approach of decomposing tables to eliminate data redundancy and undesirable insertion, update, and deletion anomalies.
First Normal Form (1NF): Each column must contain atomic (indivisible) values. No repeating groups.
Second Normal Form (2NF): Must be in 1NF and have NO partial dependencies (every non-prime attribute must be fully functionally dependent on the primary key).
Third Normal Form (3NF): Must be in 2NF and have NO transitive dependencies (no non-prime attribute depends on another non-prime attribute). Condition: For X -> A, either X is a superkey or A is a prime attribute.
Boyce-Codd Normal Form (BCNF): Stricter version of 3NF. For every non-trivial functional dependency X -> A, X MUST be a super key.`,
      summary: "Comprehensive guide to 1NF, 2NF, 3NF, and BCNF definitions, dependency rules, and anomaly prevention.",
    },
  });

  const mat2 = await prisma.studyMaterial.create({
    data: {
      userId,
      subjectId: dsSubject.id,
      topicId: treeTopic.id,
      filename: "DSA_Trees_and_BST_Notes.txt",
      fileType: "text/plain",
      extractedText: `BINARY TREES AND BST ESSENTIALS
A Binary Search Tree (BST) is a node-based binary tree data structure where:
1. The left subtree of a node contains only nodes with keys lesser than the node's key.
2. The right subtree of a node contains only nodes with keys greater than the node's key.
3. Both left and right subtrees must also be binary search trees.
Inorder Traversal: Left -> Root -> Right (produces sorted order in BST).
Time Complexities:
Search / Insertion / Deletion:
Average case: O(log n)
Worst case (skewed / degenerate tree): O(n)
Self-balancing structures like AVL Trees guarantee O(log n) worst case by maintaining balance factor |hL - hR| <= 1.`,
      summary: "Properties, traversals, and time complexities of BST and AVL trees.",
    },
  });

  // ---------------------------------------------------------
  // 4. Create Questions for realistic quizzes
  // ---------------------------------------------------------
  const questionsToCreate = [
    // Normalization Questions (DBMS - Weak Topic)
    {
      subjectId: dbmsSubject.id,
      topicId: normTopic.id,
      sourceMaterialId: mat1.id,
      questionText: "Which normal form requires eliminating transitive functional dependencies between non-prime attributes?",
      type: "mcq",
      difficulty: "medium",
      options: JSON.stringify(["First Normal Form (1NF)", "Second Normal Form (2NF)", "Third Normal Form (3NF)", "Boyce-Codd Normal Form (BCNF)"]),
      correctAnswer: "Third Normal Form (3NF)",
      explanation: "3NF explicitly requires eliminating transitive dependencies where non-prime attributes determine other non-prime attributes.",
    },
    {
      subjectId: dbmsSubject.id,
      topicId: normTopic.id,
      sourceMaterialId: mat1.id,
      questionText: "In Boyce-Codd Normal Form (BCNF), for every non-trivial functional dependency X -> Y, what strict requirement must X satisfy?",
      type: "mcq",
      difficulty: "hard",
      options: JSON.stringify(["X must be a foreign key", "X must be a super key", "X must only contain prime attributes", "X must be a candidate key without foreign references"]),
      correctAnswer: "X must be a super key",
      explanation: "In BCNF, the determinant X must strictly be a super key for every functional dependency.",
    },
    {
      subjectId: dbmsSubject.id,
      topicId: normTopic.id,
      sourceMaterialId: mat1.id,
      questionText: "A relation with a single-attribute primary key that is in 1NF is automatically in 2NF.",
      type: "true_false",
      difficulty: "easy",
      options: JSON.stringify(["True", "False"]),
      correctAnswer: "True",
      explanation: "Because partial dependency requires a composite key, any table with a single-attribute primary key in 1NF is inherently in 2NF.",
    },
    {
      subjectId: dbmsSubject.id,
      topicId: normTopic.id,
      sourceMaterialId: mat1.id,
      questionText: "What database anomaly happens when deleting a record inadvertently wipes out unrelated required information?",
      type: "mcq",
      difficulty: "easy",
      options: JSON.stringify(["Insertion Anomaly", "Deletion Anomaly", "Update Anomaly", "Modification Anomaly"]),
      correctAnswer: "Deletion Anomaly",
      explanation: "A deletion anomaly occurs when the deletion of one entity forces the unintended deletion of another entity's data.",
    },

    // Arrays Questions (DSA - Strong Topic ~91%)
    {
      subjectId: dsSubject.id,
      topicId: arrayTopic.id,
      questionText: "What is the amortized time complexity of appending an element to the end of a dynamic array (like std::vector or ArrayList)?",
      type: "mcq",
      difficulty: "easy",
      options: JSON.stringify(["O(n)", "O(1)", "O(log n)", "O(n^2)"]),
      correctAnswer: "O(1)",
      explanation: "Although array resizing takes O(n), geometric doubling distributes the cost such that the amortized cost per append is O(1).",
    },
    {
      subjectId: dsSubject.id,
      topicId: arrayTopic.id,
      questionText: "Accessing an element at index i in a contiguous memory array takes O(1) time because memory is accessed via pointer arithmetic.",
      type: "true_false",
      difficulty: "easy",
      options: JSON.stringify(["True", "False"]),
      correctAnswer: "True",
      explanation: "Contiguous layout allows constant-time direct indexing via base_address + (i * element_size).",
    },
    {
      subjectId: dsSubject.id,
      topicId: arrayTopic.id,
      questionText: "Which technique is optimal for reversing an array in-place with O(1) auxiliary space?",
      type: "mcq",
      difficulty: "easy",
      options: JSON.stringify(["Two-pointer swap from ends to center", "Recursive divide-and-conquer copying", "Auxiliary stack buffering", "Hash table indexing"]),
      correctAnswer: "Two-pointer swap from ends to center",
      explanation: "Two pointers converging towards the center swap elements in-place with O(n) time and O(1) space.",
    },

    // TCP/IP Questions (CN - Topic ~53%)
    {
      subjectId: cnSubject.id,
      topicId: tcpTopic.id,
      questionText: "What sequence of packets constitutes the standard TCP 3-way connection handshake?",
      type: "mcq",
      difficulty: "medium",
      options: JSON.stringify(["SYN -> SYN-ACK -> ACK", "ACK -> SYN -> ACK-SYN", "FIN -> ACK -> FIN-ACK", "SYN -> ACK -> DATA"]),
      correctAnswer: "SYN -> SYN-ACK -> ACK",
      explanation: "Client initiates with SYN, server responds with SYN-ACK, client completes handshake with ACK.",
    },
    {
      subjectId: cnSubject.id,
      topicId: tcpTopic.id,
      questionText: "Which TCP header flag is sent to forcefully reset an invalid or rejected connection?",
      type: "mcq",
      difficulty: "medium",
      options: JSON.stringify(["FIN", "RST", "URG", "PSH"]),
      correctAnswer: "RST",
      explanation: "The RST (Reset) flag immediately aborts an invalid or rejected TCP connection.",
    },

    // SQL Questions (DBMS - Strong Topic ~87%)
    {
      subjectId: dbmsSubject.id,
      topicId: sqlTopic.id,
      questionText: "Which SQL clause is used to filter the output of grouped aggregate results produced by GROUP BY?",
      type: "mcq",
      difficulty: "easy",
      options: JSON.stringify(["WHERE", "HAVING", "ORDER BY", "FILTER"]),
      correctAnswer: "HAVING",
      explanation: "WHERE filters rows before aggregation, while HAVING filters aggregated group results after GROUP BY.",
    },
  ];

  const createdQuestions = [];
  for (const q of questionsToCreate) {
    const record = await prisma.question.create({
      data: q,
    });
    createdQuestions.push(record);
  }

  // ---------------------------------------------------------
  // 5. Create Realistic Quiz Attempts with deliberate Weak & Strong stats
  // ---------------------------------------------------------

  // Quiz 1: DBMS Diagnostic Quiz (Produces Weak Normalization ~48%)
  const quiz1 = await prisma.quiz.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      title: "DBMS Diagnostic Assessment 1",
      questions: {
        create: createdQuestions
          .filter((q) => q.subjectId === dbmsSubject.id)
          .map((q, idx) => ({
            questionId: q.id,
            order: idx + 1,
          })),
      },
    },
  });

  const normQ = createdQuestions.filter((q) => q.topicId === normTopic.id);
  const sqlQ = createdQuestions.filter((q) => q.topicId === sqlTopic.id);

  // Attempt 1: 2 days ago
  const attempt1Date = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const attempt1 = await prisma.quizAttempt.create({
    data: {
      userId,
      quizId: quiz1.id,
      score: 2,
      totalQuestions: 5,
      startedAt: attempt1Date,
      completedAt: new Date(attempt1Date.getTime() + 14 * 60 * 1000),
    },
  });

  // Normalization answers: Student got 2 wrong (repeated mistakes on BCNF and 3NF!)
  await prisma.answer.create({
    data: {
      attemptId: attempt1.id,
      questionId: normQ[0].id,
      selectedAnswer: "Second Normal Form (2NF)", // WRONG!
      isCorrect: false,
      timeTaken: 45,
      createdAt: attempt1Date,
    },
  });

  await prisma.answer.create({
    data: {
      attemptId: attempt1.id,
      questionId: normQ[1].id,
      selectedAnswer: "X must only contain prime attributes", // WRONG!
      isCorrect: false,
      timeTaken: 65,
      createdAt: attempt1Date,
    },
  });

  await prisma.answer.create({
    data: {
      attemptId: attempt1.id,
      questionId: normQ[2].id,
      selectedAnswer: "True", // CORRECT
      isCorrect: true,
      timeTaken: 25,
      createdAt: attempt1Date,
    },
  });

  // SQL Answer: Correct
  await prisma.answer.create({
    data: {
      attemptId: attempt1.id,
      questionId: sqlQ[0].id,
      selectedAnswer: "HAVING", // CORRECT
      isCorrect: true,
      timeTaken: 18,
      createdAt: attempt1Date,
    },
  });

  // Attempt 2: Yesterday (normalization retest - still missed BCNF superkey question!)
  const attempt2Date = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
  const attempt2 = await prisma.quizAttempt.create({
    data: {
      userId,
      quizId: quiz1.id,
      score: 3,
      totalQuestions: 4,
      startedAt: attempt2Date,
      completedAt: new Date(attempt2Date.getTime() + 9 * 60 * 1000),
    },
  });

  await prisma.answer.create({
    data: {
      attemptId: attempt2.id,
      questionId: normQ[0].id,
      selectedAnswer: "Third Normal Form (3NF)", // NOW CORRECT!
      isCorrect: true,
      timeTaken: 30,
      createdAt: attempt2Date,
    },
  });

  await prisma.answer.create({
    data: {
      attemptId: attempt2.id,
      questionId: normQ[1].id,
      selectedAnswer: "X must only contain prime attributes", // REPEATED MISTAKE!
      isCorrect: false,
      timeTaken: 72,
      createdAt: attempt2Date,
    },
  });

  // Quiz 2: Data Structures Arrays (Produces Strong Arrays ~91%)
  const arrayQ = createdQuestions.filter((q) => q.topicId === arrayTopic.id);
  const quiz2 = await prisma.quiz.create({
    data: {
      userId,
      subjectId: dsSubject.id,
      title: "DSA Arrays & Complexity Drill",
      questions: {
        create: arrayQ.map((q, idx) => ({
          questionId: q.id,
          order: idx + 1,
        })),
      },
    },
  });

  const attempt3 = await prisma.quizAttempt.create({
    data: {
      userId,
      quizId: quiz2.id,
      score: 3,
      totalQuestions: 3,
      startedAt: now,
      completedAt: new Date(now.getTime() + 5 * 60 * 1000),
    },
  });

  for (const q of arrayQ) {
    await prisma.answer.create({
      data: {
        attemptId: attempt3.id,
        questionId: q.id,
        selectedAnswer: q.correctAnswer, // ALL CORRECT
        isCorrect: true,
        timeTaken: 20,
        createdAt: now,
      },
    });
  }

  // Quiz 3: Computer Networks TCP/IP (Produces ~50% Needs Improvement)
  const tcpQ = createdQuestions.filter((q) => q.topicId === tcpTopic.id);
  const quiz3 = await prisma.quiz.create({
    data: {
      userId,
      subjectId: cnSubject.id,
      title: "Computer Networks Fundamentals Diagnostic",
      questions: {
        create: tcpQ.map((q, idx) => ({
          questionId: q.id,
          order: idx + 1,
        })),
      },
    },
  });

  const attempt4 = await prisma.quizAttempt.create({
    data: {
      userId,
      quizId: quiz3.id,
      score: 1,
      totalQuestions: 2,
      startedAt: now,
      completedAt: new Date(now.getTime() + 6 * 60 * 1000),
    },
  });

  await prisma.answer.create({
    data: {
      attemptId: attempt4.id,
      questionId: tcpQ[0].id,
      selectedAnswer: "SYN -> SYN-ACK -> ACK", // CORRECT
      isCorrect: true,
      timeTaken: 15,
      createdAt: now,
    },
  });

  await prisma.answer.create({
    data: {
      attemptId: attempt4.id,
      questionId: tcpQ[1].id,
      selectedAnswer: "FIN", // WRONG
      isCorrect: false,
      timeTaken: 40,
      createdAt: now,
    },
  });

  // ---------------------------------------------------------
  // 6. Create Adaptive Study Plan with realistic tasks
  // ---------------------------------------------------------
  const studyPlan = await prisma.studyPlan.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      examDate: examDateDBMS,
      availableHoursPerDay: 2.0,
      preferredDays: "Mon,Tue,Wed,Thu,Fri,Sat,Sun",
      tasks: {
        create: [
          {
            topicId: normTopic.id,
            title: "Review BCNF Super Key Constraints & 3NF Elimination",
            date: now,
            duration: 40,
            taskType: "learn",
            priority: "high",
            status: "pending",
          },
          {
            topicId: normTopic.id,
            title: "Practice 10 Targeted Normalization Questions",
            date: now,
            duration: 30,
            taskType: "practice",
            priority: "high",
            status: "pending",
          },
          {
            topicId: sqlTopic.id,
            title: "Speed Revision: SQL HAVING vs WHERE clauses",
            date: now,
            duration: 20,
            taskType: "revise",
            priority: "low",
            status: "completed",
          },
          {
            topicId: normTopic.id,
            title: "Retest Previous Normalization Mistakes",
            date: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000),
            duration: 35,
            taskType: "revise",
            priority: "high",
            status: "pending",
          },
          {
            topicId: sqlTopic.id,
            title: "Mock Test: Full Relational Model & SQL Assessment",
            date: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
            duration: 60,
            taskType: "mock_test",
            priority: "medium",
            status: "pending",
          },
        ],
      },
    },
  });

  // ---------------------------------------------------------
  // 7. Create Sample Past Examination Papers & Historical Patterns
  // ---------------------------------------------------------
  // DBMS Past Papers (5 papers: 2021, 2022, 2023, 2024, 2025)
  const dbmsPaper2021 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      title: "DBMS End-Semester Exam 2021",
      examYear: "2021",
      filename: "DBMS_EndSem_2021.pdf",
      extractedText: "Q1. Define SQL and explain Group By clause (5 marks).\nQ2. Explain ACID properties in DBMS (10 marks).\nQ3. What is an ER diagram? (5 marks).",
      processingStatus: "completed",
    },
  });

  const dbmsPaper2022 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      title: "DBMS University Examination 2022",
      examYear: "2022",
      filename: "DBMS_University_2022.pdf",
      extractedText: "Q1. Explain normalization and its normal forms with examples (10 marks).\nQ2. Differentiate between 2NF and 3NF (5 marks).\nQ3. What is Serializability? (5 marks).",
      processingStatus: "completed",
    },
  });

  const dbmsPaper2023 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      title: "DBMS University Examination 2023",
      examYear: "2023",
      filename: "DBMS_University_2023.pdf",
      extractedText: "Q1. Explain 1NF, 2NF and 3NF with schema decomposition examples (10 marks).\nQ2. What is Two-Phase Locking (2PL)? (5 marks).\nQ3. Explain SQL HAVING vs WHERE with queries (5 marks).",
      processingStatus: "completed",
    },
  });

  const dbmsPaper2024 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      title: "DBMS Model Examination 2024",
      examYear: "2024",
      filename: "DBMS_ModelExam_2024.pdf",
      extractedText: "Q1. Explain normalization and its normal forms. Focus on BCNF and 3NF differences (10 marks).\nQ2. Define functional dependencies and Armstrong's axioms (5 marks).\nQ3. Explain ACID properties and recovery management (10 marks).",
      processingStatus: "completed",
    },
  });

  const dbmsPaper2025 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dbmsSubject.id,
      title: "DBMS University Examination 2025",
      examYear: "2025",
      filename: "DBMS_University_2025.pdf",
      extractedText: "Q1. Explain normalization and its normal forms with suitable relational instances (10 marks).\nQ2. Describe the different levels of database normalization (5 marks).\nQ3. Explain Two-Phase Locking and deadlock prevention techniques (10 marks).",
      processingStatus: "completed",
    },
  });

  // DBMS Past Paper Questions
  const dbmsUnit2 = dbmsSubject.units.find((u) => u.name.includes("Unit 2"))!;
  const dbmsUnit1 = dbmsSubject.units.find((u) => u.name.includes("Unit 1"))!;
  const dbmsUnit3 = dbmsSubject.units.find((u) => u.name.includes("Unit 3"))!;

  await prisma.pastPaperQuestion.createMany({
    data: [
      // 2021
      {
        pastPaperId: dbmsPaper2021.id,
        questionText: "Define SQL and explain Group By and Having clauses with syntax and examples.",
        questionType: "descriptive",
        marks: 5,
        unitId: dbmsUnit1.id,
        topicId: sqlTopic.id,
        difficulty: "easy",
        normalizedQuestion: "explain sql group by and having clauses",
      },
      // 2022 (Normalization appeared)
      {
        pastPaperId: dbmsPaper2022.id,
        questionText: "Explain normalization and its normal forms with examples.",
        questionType: "descriptive",
        marks: 10,
        unitId: dbmsUnit2.id,
        topicId: normTopic.id,
        difficulty: "medium",
        normalizedQuestion: "explain normalization and its normal forms",
      },
      {
        pastPaperId: dbmsPaper2022.id,
        questionText: "Differentiate between 2NF and 3NF. How does 3NF eliminate transitive dependency?",
        questionType: "descriptive",
        marks: 5,
        unitId: dbmsUnit2.id,
        topicId: normTopic.id,
        difficulty: "medium",
        normalizedQuestion: "differentiate between 2nf and 3nf",
      },
      // 2023 (Normalization appeared)
      {
        pastPaperId: dbmsPaper2023.id,
        questionText: "Explain 1NF, 2NF and 3NF with schema decomposition examples.",
        questionType: "descriptive",
        marks: 10,
        unitId: dbmsUnit2.id,
        topicId: normTopic.id,
        difficulty: "medium",
        normalizedQuestion: "explain 1nf 2nf and 3nf decomposition",
      },
      {
        pastPaperId: dbmsPaper2023.id,
        questionText: "Explain SQL HAVING vs WHERE with queries.",
        questionType: "short",
        marks: 5,
        unitId: dbmsUnit1.id,
        topicId: sqlTopic.id,
        difficulty: "easy",
        normalizedQuestion: "explain sql having vs where",
      },
      // 2024 (Normalization appeared)
      {
        pastPaperId: dbmsPaper2024.id,
        questionText: "Explain normalization and its normal forms. Focus on BCNF and 3NF differences.",
        questionType: "descriptive",
        marks: 10,
        unitId: dbmsUnit2.id,
        topicId: normTopic.id,
        difficulty: "hard",
        normalizedQuestion: "explain normalization and its normal forms",
      },
      // 2025 (Normalization appeared)
      {
        pastPaperId: dbmsPaper2025.id,
        questionText: "Explain normalization and its normal forms with suitable relational instances.",
        questionType: "descriptive",
        marks: 10,
        unitId: dbmsUnit2.id,
        topicId: normTopic.id,
        difficulty: "medium",
        normalizedQuestion: "explain normalization and its normal forms",
      },
      {
        pastPaperId: dbmsPaper2025.id,
        questionText: "Describe the different levels of database normalization.",
        questionType: "descriptive",
        marks: 5,
        unitId: dbmsUnit2.id,
        topicId: normTopic.id,
        difficulty: "medium",
        normalizedQuestion: "describe the different levels of database normalization",
      },
    ],
  });

  // DBMS Question Patterns
  await prisma.questionPattern.createMany({
    data: [
      {
        subjectId: dbmsSubject.id,
        topicId: normTopic.id,
        patternType: "repeated",
        description: 'Repeated Question: "Explain normalization and its normal forms."',
        frequency: 3,
        yearsAppeared: JSON.stringify(["2022", "2024", "2025"]),
        evidence: "Appeared verbatim or near-verbatim in 3 university exam cycles (2022, 2024, 2025) as a high-weightage 10-mark question.",
      },
      {
        subjectId: dbmsSubject.id,
        topicId: normTopic.id,
        patternType: "similar",
        description: 'Similar Concept Pattern: "Describe levels of database normalization (1NF, 2NF, 3NF, BCNF)"',
        frequency: 4,
        yearsAppeared: JSON.stringify(["2022", "2023", "2024", "2025"]),
        evidence: "Conceptual variation in questions comparing 2NF, 3NF and BCNF appeared in 4 out of 5 historical papers.",
      },
      {
        subjectId: dbmsSubject.id,
        topicId: normTopic.id,
        patternType: "frequent_concept",
        description: "High-Weightage Long-Answer Concept: Schema Normalization & Decompositions",
        frequency: 4,
        yearsAppeared: JSON.stringify(["2022", "2023", "2024", "2025"]),
        evidence: "Normalization accounts for an average of 15 marks per examination across 4 out of 5 uploaded papers.",
      },
      {
        subjectId: dbmsSubject.id,
        topicId: sqlTopic.id,
        patternType: "frequent_concept",
        description: "SQL Aggregate Functions and Filtering (GROUP BY, HAVING)",
        frequency: 2,
        yearsAppeared: JSON.stringify(["2021", "2023"]),
        evidence: "Regularly tested as a 5-mark conceptual or query-writing question in 2 out of 5 papers.",
      },
    ],
  });

  // Data Structures Past Papers (4 papers: 2022, 2023, 2024, 2025)
  const dsPaper2022 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dsSubject.id,
      title: "Data Structures University Exam 2022",
      examYear: "2022",
      filename: "DSA_University_2022.pdf",
      extractedText: "Q1. Explain Binary Tree Traversals (Inorder, Preorder, Postorder) with recursive algorithms (10 marks).\nQ2. Dynamic Array amortized complexity (5 marks).\nQ3. Dijkstra's Algorithm (10 marks).",
      processingStatus: "completed",
    },
  });

  const dsPaper2023 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dsSubject.id,
      title: "Data Structures University Exam 2023",
      examYear: "2023",
      filename: "DSA_University_2023.pdf",
      extractedText: "Q1. Construct a Binary Search Tree (BST) from given keys and demonstrate node deletion cases (10 marks).\nQ2. Explain Inorder traversal property of BST (5 marks).\nQ3. Singly vs Doubly Linked List (5 marks).",
      processingStatus: "completed",
    },
  });

  const dsPaper2024 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dsSubject.id,
      title: "Data Structures University Exam 2024",
      examYear: "2024",
      filename: "DSA_University_2024.pdf",
      extractedText: "Q1. Explain Binary Tree Traversals and prove why Inorder + Preorder uniquely reconstructs a binary tree (10 marks).\nQ2. Self-balancing AVL tree rotations (LL, RR, LR, RL) with diagrams (10 marks).\nQ3. Breadth First Search (BFS) vs DFS (5 marks).",
      processingStatus: "completed",
    },
  });

  const dsPaper2025 = await prisma.pastPaper.create({
    data: {
      userId,
      subjectId: dsSubject.id,
      title: "Data Structures University Exam 2025",
      examYear: "2025",
      filename: "DSA_University_2025.pdf",
      extractedText: "Q1. Compare BST vs AVL Trees for worst-case search complexity. Write BST Search and Insertion algorithms (10 marks).\nQ2. Dynamic Arrays vs Linked Lists memory locality (5 marks).\nQ3. Dijkstra's shortest path algorithm implementation (10 marks).",
      processingStatus: "completed",
    },
  });

  const dsUnit4 = dsSubject.units.find((u) => u.name.includes("Unit 4"))!;
  const dsUnit2 = dsSubject.units.find((u) => u.name.includes("Unit 2"))!;
  const dsUnit5 = dsSubject.units.find((u) => u.name.includes("Unit 5"))!;

  await prisma.pastPaperQuestion.createMany({
    data: [
      {
        pastPaperId: dsPaper2022.id,
        questionText: "Explain Binary Tree Traversals (Inorder, Preorder, Postorder) with recursive algorithms.",
        questionType: "descriptive",
        marks: 10,
        unitId: dsUnit4.id,
        topicId: treeTopic.id,
        difficulty: "medium",
        normalizedQuestion: "explain binary tree traversals",
      },
      {
        pastPaperId: dsPaper2023.id,
        questionText: "Construct a Binary Search Tree (BST) from given keys and demonstrate node deletion cases.",
        questionType: "descriptive",
        marks: 10,
        unitId: dsUnit4.id,
        topicId: treeTopic.id,
        difficulty: "hard",
        normalizedQuestion: "construct binary search tree and node deletion",
      },
      {
        pastPaperId: dsPaper2024.id,
        questionText: "Explain Binary Tree Traversals and prove why Inorder + Preorder uniquely reconstructs a binary tree.",
        questionType: "descriptive",
        marks: 10,
        unitId: dsUnit4.id,
        topicId: treeTopic.id,
        difficulty: "hard",
        normalizedQuestion: "explain binary tree traversals",
      },
      {
        pastPaperId: dsPaper2025.id,
        questionText: "Compare BST vs AVL Trees for worst-case search complexity. Write BST Search and Insertion algorithms.",
        questionType: "descriptive",
        marks: 10,
        unitId: dsUnit4.id,
        topicId: treeTopic.id,
        difficulty: "hard",
        normalizedQuestion: "compare bst vs avl trees search complexity",
      },
    ],
  });

  await prisma.questionPattern.createMany({
    data: [
      {
        subjectId: dsSubject.id,
        topicId: treeTopic.id,
        patternType: "frequent_concept",
        description: "Trees & BST Operations (Traversals, Insertion, Deletion)",
        frequency: 4,
        yearsAppeared: JSON.stringify(["2022", "2023", "2024", "2025"]),
        evidence: "Appeared in 4 of 4 historical papers (100% frequency). Consistently assigned 10 marks as a major core problem.",
      },
      {
        subjectId: dsSubject.id,
        topicId: treeTopic.id,
        patternType: "repeated",
        description: 'Repeated Question: "Binary Tree Traversals and properties"',
        frequency: 2,
        yearsAppeared: JSON.stringify(["2022", "2024"]),
        evidence: "Appeared in 2022 and 2024 focusing on traversal algorithms and tree reconstruction.",
      },
    ],
  });

  return {
    userId,
    email: DEMO_USER_EMAIL,
    subjectsCount: 3,
    studyPlanId: studyPlan.id,
    pastPapersCount: 9,
  };
}
