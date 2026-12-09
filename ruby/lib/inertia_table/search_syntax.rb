# frozen_string_literal: true

module InertiaTable
  # Parses Power Search syntax identically to `inertia-table-react` and `laravel-table`:
  #   status:active,pending -status:deleted visits:>=100 created:2025-01-01..2025-12-31 "Ada Lovelace"
  class SearchSyntax
    Result = Struct.new(:tokens, :free_text, :diagnostics, keyword_init: true)

    TOKEN_PATTERN = /\A(-?)([a-zA-Z_][a-zA-Z0-9_.-]*):(.*)\z/
    CMP_PATTERN = /\A(>=|<=|>|<)(.+)\z/

    def self.parse(input, allowed_keys: [])
      new(allowed_keys: allowed_keys).parse(input.to_s)
    end

    def initialize(allowed_keys: [])
      @allowed_keys = allowed_keys.map { |k| k.to_s.downcase }
    end

    def parse(input)
      parts = split_preserving_quotes(input)
      tokens = []
      free_parts = []
      diagnostics = []

      parts.each do |part|
        match = TOKEN_PATTERN.match(part)
        unless match
          free_parts << strip_quotes(part)
          next
        end

        negated = match[1] == "-"
        key = match[2].downcase
        raw_val = match[3]

        if raw_val.empty?
          err = %(Missing value for "#{key}:")
          diagnostics << err
          tokens << { "raw" => part, "key" => key, "negated" => negated, "operator" => nil, "value" => "", "valid" => false, "error" => err }
          next
        end

        if @allowed_keys.any? && key != "is" && !@allowed_keys.include?(key)
          err = %(Unknown search key "#{key}")
          diagnostics << err
          tokens << { "raw" => part, "key" => key, "negated" => negated, "operator" => nil, "value" => strip_quotes(raw_val), "valid" => false, "error" => err }
          next
        end

        if !quoted?(raw_val) && raw_val.include?("..")
          start_val, end_val = raw_val.split("..", 2)
          tokens << {
            "raw" => part, "key" => key, "negated" => negated, "operator" => "between",
            "value" => [strip_quotes(start_val.to_s), strip_quotes(end_val.to_s)], "valid" => true, "error" => nil
          }
          next
        end

        if !quoted?(raw_val) && (cmp = CMP_PATTERN.match(raw_val))
          tokens << {
            "raw" => part, "key" => key, "negated" => negated, "operator" => cmp[1],
            "value" => strip_quotes(cmp[2]), "valid" => true, "error" => nil
          }
          next
        end

        if !quoted?(raw_val) && raw_val.include?(",")
          vals = raw_val.split(",").map { |v| strip_quotes(v.strip) }.reject(&:empty?)
          tokens << {
            "raw" => part, "key" => key, "negated" => negated, "operator" => "in",
            "value" => vals, "valid" => true, "error" => nil
          }
          next
        end

        tokens << {
          "raw" => part, "key" => key, "negated" => negated, "operator" => "equals",
          "value" => strip_quotes(raw_val), "valid" => true, "error" => nil
        }
      end

      Result.new(tokens: tokens, free_text: free_parts.join(" "), diagnostics: diagnostics)
    end

    private

    def split_preserving_quotes(str)
      parts = []
      current = +""
      in_quotes = false
      quote_char = nil

      str.each_char do |ch|
        if in_quotes
          current << ch
          in_quotes = false if ch == quote_char
        elsif ch == '"' || ch == "'"
          in_quotes = true
          quote_char = ch
          current << ch
        elsif ch.match?(/\s/)
          unless current.empty?
            parts << current
            current = +""
          end
        else
          current << ch
        end
      end
      parts << current unless current.empty?
      parts
    end

    def quoted?(str)
      str.length >= 2 && ((str.start_with?('"') && str.end_with?('"')) || (str.start_with?("'") && str.end_with?("'")))
    end

    def strip_quotes(str)
      quoted?(str) ? str[1..-2] : str
    end
  end
end
