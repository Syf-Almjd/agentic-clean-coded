# Review lenses

Use one as an extra pass. Each finding still needs evidence and a concrete case.

**Product.** Does the change solve the stated problem for the stated user? Walk the main path, then first use, empty, error and returning states. Name anything built that nobody asked for and any claim the product cannot support.

**Design.** Judge rendered screenshots at the project's breakpoints, not only code. Use the design-rules skill. If a design layer such as Impeccable is installed, run its critique and audit and merge the results into this report. Treat blocked tasks, unreadable text and missing keyboard access as P0 or P1. Taste is P3.

**Architecture.** Use the vocabulary in the architecture skill. Look for shallow modules, leaked decisions, new cycles and interfaces with one caller. Compare the dependency direction before and after. If Archify is installed, produce the architecture delta from source evidence.

**Test.** For each acceptance check and fixed bug, find the test that would fail if it broke. Break the code in a scratch copy to confirm for the riskiest ones. Flag tests that assert mocks, repeat the implementation or cannot fail.

**Security.** Trace untrusted input from entry to use. Check authorization on every changed route and object, injection, secrets in code, logs and history, unsafe file paths and URLs, new dependencies and install scripts, and data exposed in errors. Report a realistic attack for each finding. Never print a secret's value. Say clearly that this is not a penetration test.
