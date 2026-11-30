from django.contrib.auth.tokens import PasswordResetTokenGenerator
import json


class UsuarioPasswordResetTokenGenerator(PasswordResetTokenGenerator):
    def _make_hash_value(self, user, timestamp):
        return json.dumps(
            [user.pk, user.senha, user.email, timestamp],
            separators=(',', ':'),
        )


password_reset_token_generator = UsuarioPasswordResetTokenGenerator()
