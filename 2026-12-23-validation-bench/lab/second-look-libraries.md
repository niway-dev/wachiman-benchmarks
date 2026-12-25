Now read the same pull request once more, only for what it expects from the libraries it uses. This is your only task now. The source of those libraries is in a folder outside the repository, at the version the change uses. Do not repeat a candidate you already gave.
- For every library call, option, returned value and event in the changed code: open the library and read what it really does, with this version.
- Ask of each one: what does it return when the data is missing? what does it throw, and when? what does it keep, close or cache? does it run at the time and in the order this code expects? does this option exist?
- If two versions of one library are there, the change moved from one to the other: compare the parts this code uses.
- A difference between what the code expects and what the library does is a candidate. Name the library file and line in `evidence`.
- `path` and `line`: the changed line of the repository that causes the failure, in the head version of the file.
- No limit on the number of candidates. If the libraries do what the code expects, return none.
