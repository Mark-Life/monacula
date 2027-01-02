# Security

**Found a hole? Please do not open a public issue.** Write to us in private: [Report a vulnerability](https://github.com/Mark-Life/monacula/security/advisories/new). If that page does not open for you, open an issue that says only "I have a security report", and we give you a private way.

Say what an attacker can do, and how to see it: a file, a command, the version (`monacula --version`) and your system. This is a small project without a fixed time to answer. We fix only the newest version.

## What counts

- A file, a link, a picture or a Markdown page that makes the editor run a program, write a file, or send something without your click.
- A way past the signature of an update: [what is checked](docs/updates.md).
- A text that makes a package of ours read or write outside its memory.
- Something in this repository that lets a stranger change what we publish.

## What we know

- The files have no signature of Apple or Microsoft. `SHA256SUMS` stands beside them, and updates carry [our own signature](docs/updates.md#what-it-sends).
- The cryptography of Blood 0.0.28, which checks that signature, has not been reviewed by others. The `curl` of your system and HTTPS come first.
- A text that is not saved lies on your disk as it is, for your user only, not encrypted.
