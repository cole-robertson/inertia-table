# frozen_string_literal: true

require "base64"
require "json"
require "openssl"
require "active_support/security_utils"

module InertiaTable
  class InvalidTokenError < StandardError; end

  # Signs and verifies expiring, user-scoped HMAC-SHA256 endpoint tokens so table
  # actions, inline edits, row expansion, lazy filter options, exports, and saved views
  # cannot be forged or replayed across users or tables.
  class Signer
    def initialize(secret: nil, ttl: nil)
      @secret = secret || InertiaTable.configuration.resolved_secret_key
      @ttl = ttl || InertiaTable.configuration.token_ttl
    end

    def sign(payload, expires_in: @ttl)
      envelope = {
        "p" => payload,
        "exp" => Time.now.to_i + expires_in.to_i
      }
      encoded = Base64.urlsafe_encode64(JSON.generate(envelope), padding: false)
      sig = hmac(encoded)
      "#{encoded}.#{sig}"
    end

    def verify(token, expected_user_id: nil, expected_purpose: nil)
      raise InvalidTokenError, "Missing token" if token.nil? || token.empty?

      encoded, sig = token.to_s.split(".", 2)
      raise InvalidTokenError, "Malformed token" if encoded.nil? || sig.nil?

      expected_sig = hmac(encoded)
      unless ActiveSupport::SecurityUtils.secure_compare(sig, expected_sig)
        raise InvalidTokenError, "Invalid signature"
      end

      envelope = JSON.parse(Base64.urlsafe_decode64(encoded))
      raise InvalidTokenError, "Token expired" if envelope["exp"].to_i < Time.now.to_i

      payload = envelope["p"]
      if expected_purpose && payload["purpose"].to_s != expected_purpose.to_s
        raise InvalidTokenError, "Token purpose mismatch"
      end
      if !expected_user_id.nil? && payload["user_id"].to_s != expected_user_id.to_s
        raise InvalidTokenError, "Token user mismatch"
      end

      payload
    rescue JSON::ParserError, ArgumentError => e
      raise InvalidTokenError, "Corrupt token: #{e.message}"
    end

    private

    def hmac(data)
      Base64.urlsafe_encode64(
        OpenSSL::HMAC.digest("SHA256", @secret.to_s, data),
        padding: false
      )
    end
  end
end
