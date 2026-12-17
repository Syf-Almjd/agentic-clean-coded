# Contracts

1. Find the source of truth: schema, types, published docs or existing clients. Find consumers in this repository and ask about ones outside it.
2. Compare before and after. Removing or renaming a field, making an input required, narrowing accepted values, widening returned values, changing error codes, defaults, ordering or pagination can all break a client.
3. Call the running service for success, invalid input, missing permission, not found and repeated requests. Check status, body and headers against the schema.
4. Run the project's contract or schema comparison tool if it has one. Otherwise keep a request and response example as a test.
5. For a breaking change, show a path where old and new clients both work, the order of releases and when the old form can go.

For a library, test the built package from a clean consumer project rather than importing the source.
