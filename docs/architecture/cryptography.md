# Envelope encryption

A new secret value gets its own data encryption key (DEK). The [secret service](../../backend/app/services/secrets.py) encrypts the value with AES-256-GCM and stores ciphertext, nonce and authentication tag. Names, descriptions, notes, categories and tags remain searchable or visible as metadata.

The [key service](../../backend/app/services/key_management.py) wraps each DEK with a key encryption key (KEK). The configured master key wraps the KEK. During a value read, the API unwraps the necessary keys and decrypts the value in process.

## Rotation and recovery

KEK rotation rewraps data keys. It does not replace a leaked application password, change the master key or remove historical versions. The [integration test](../../backend/tests/test_postgres_workflow.py) checks that a two-version secret remains readable after rotation.

Keep the master key available independently of the database. Replacing `MASTER_KEY_HEX` in an existing installation can make saved data unreadable. Local development relies on an environment variable for this key.
