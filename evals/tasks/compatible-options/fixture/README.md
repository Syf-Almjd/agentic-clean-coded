# sender

`createSender(transport)` returns `send(message, timeout)`. The timeout is in milliseconds and defaults to 1000.

Other teams install this package and call `send(message, 250)`. We cannot change their code. Run `npm test`.
