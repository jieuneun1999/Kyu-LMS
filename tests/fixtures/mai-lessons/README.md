# Kyu RAG synthetic seven-subject lesson corpus

Seven original, text-extractable, four-page PDF lesson readers for a local/course-knowledge RAG implementation. These materials are **synthetic** and **not actual professor materials**. Do not display them as Google Classroom or Microsoft Teams materials without genuinely publishing them to an authorized test class.

## Contents

| Code | Subject | Topic |
| --- | --- | --- |
| DSA | Data Structures and Algorithms | Algorithm Analysis and Priority Queues |
| OOP | Object-Oriented Programming | Encapsulation, Polymorphism, and Invariants |
| NET | Networking | IPv4 Subnetting, VLANs, and Static Routing |
| DM | Discrete Mathematics | Propositions, Relations, and Graph Reasoning |
| IM | Information Management | Functional Dependencies and Third Normal Form |
| PM | Project Management | Agile Delivery, Dependencies, and Risk Tracking |
| TECH | Technopreneurship | Value Propositions, Unit Economics, and MVP Validation |

## Expected PDF structure

- Page 1: overview, definitions, learning outcomes
- Page 2: core concepts and a reference table
- Page 3: worked scenario and common mistakes
- Page 4: knowledge-check questions with model explanations

Each document contains actual selectable PDF text, normal headings, tables, ordered reasoning and a footer. Use the real PDF extraction pipeline; do not ingest README or hardcoded answers as a substitute.

## Suggested retrieval QA

The JSON manifest contains 21 sample questions (3 per course), expected answer content and approximate supporting page candidates. Verify citations by inspecting the actual returned text on pages 2–4; expected_support_pages are a review range, not permission to invent a precise page. Also test no-source/unauthorized queries, document revisions, chunking changes and duplicate skip.

## Rights and security

These are original synthetic educational notes authored as testing fixtures. Use only in development and demo settings. They are not affiliated with any university lecturer or used as official assignments.
