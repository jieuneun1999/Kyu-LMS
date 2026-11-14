export const subjects = [
  { code: 'DSA', title: 'Data Structures and Algorithms', format: 'pdf', reference: 'Searching sorted collections', text: [
    'Binary search requires data ordered by the same comparator used for the search.',
    'At each step, compare the target with the middle element and discard half of the remaining interval.',
    'Ten sorted elements need at most four comparisons. The number of comparisons grows logarithmically.',
    'An unsorted collection needs a linear scan or preprocessing before binary search.',
  ] },
  { code: 'OOP', title: 'Object-Oriented Programming', format: 'docx', reference: 'Classes and interfaces', text: [
    'A class groups state and behavior. Keep state private when outside code could violate an invariant.',
    'An interface states what clients may call without binding them to one implementation.',
    'A CheckoutService can depend on a PaymentGateway interface. A test gateway can record calls without charging money.',
    'Composition lets the service use a gateway without inheriting from it.',
  ] },
  { code: 'NET', title: 'Networking', format: 'pdf', reference: 'Routing fundamentals', text: [
    'Routers choose the matching route with the longest prefix. A /24 match beats a /16 match.',
    'The default IPv4 route is 0.0.0.0/0 and applies when no more specific entry matches.',
    'For 192.0.2.18, compare routes 192.0.2.0/24 and 192.0.0.0/16. The /24 is more specific.',
    'After choosing the route, send the packet toward its next hop or the directly connected network.',
  ], revision: ['If two routes share the same prefix, the routing implementation compares route preference and metric.'] },
  { code: 'DM', title: 'Discrete Mathematics', format: 'docx', reference: 'Relations and equivalence', text: [
    'A binary relation on a set is a subset of the Cartesian product of the set with itself.',
    'An equivalence relation is reflexive, symmetric and transitive.',
    'Integers with the same remainder modulo 3 are equivalent. This forms three disjoint equivalence classes.',
    'The equivalence classes partition the domain: every element belongs to exactly one class.',
  ] },
  { code: 'IM', title: 'Information Management', format: 'pptx', reference: 'Relational normalization', text: [
    'A functional dependency X determines Y when rows that agree on X must agree on Y.',
    'In a loan table, a BookId can determine BookTitle even when the key also includes LoanId.',
    'Move book details into a Book table and keep a BookId foreign key on the loan record.',
    'Check that joining the two resulting tables reconstructs the original facts without spurious rows.',
  ] },
  { code: 'PM', title: 'Project Management', format: 'docx', reference: 'Planning a small release', text: [
    'A milestone has an observable acceptance condition and a person responsible for verification.',
    'List dependencies before assigning dates. A test requiring a deployed build cannot finish ahead of deployment.',
    'Flag a risk with likelihood, impact, owner and a response. Review it when the dependency changes.',
    'A demo checkpoint can record tested behavior while leaving production readiness open.',
  ] },
  { code: 'TECH', title: 'Technopreneurship', format: 'pptx', reference: 'Testing a customer problem', text: [
    'A customer interview should test a specific problem hypothesis before presenting a proposed solution.',
    'Ask for the most recent example, the workaround used, and what time or effort it took.',
    'Summarize observed evidence and identify what would disprove the hypothesis.',
    'Run a small experiment with a success threshold before committing to a full implementation.',
  ] },
];

// Provider-backed classes keep their own identities. Move a subject to Google only after actual enrollment is verified.
export const defaultEnrollment = {
  coursebridge: subjects.map(subject => subject.code),
  google_classroom: [],
};
