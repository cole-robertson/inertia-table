# frozen_string_literal: true

module InertiaTable
  class Url
    attr_reader :url, :http_method, :preserve_scroll_flag, :preserve_state_flag,
                :prefetch_flag, :download_flag, :external_flag, :modal_config, :payload_data

    def self.make(url = nil)
      new(url)
    end

    def initialize(url = nil)
      @url = url
      @http_method = "get"
      @preserve_scroll_flag = false
      @preserve_state_flag = false
      @prefetch_flag = false
      @download_flag = false
      @external_flag = false
      @modal_config = false
      @payload_data = nil
    end

    def to(path)
      @url = path.to_s
      self
    end

    def method(verb)
      @http_method = verb.to_s.downcase
      self
    end

    def preserve_scroll(flag = true)
      @preserve_scroll_flag = flag
      self
    end

    def preserve_state(flag = true)
      @preserve_state_flag = flag
      self
    end

    def prefetch(flag = true)
      @prefetch_flag = flag
      self
    end

    def download(flag = true)
      @download_flag = flag
      self
    end

    def external(flag = true)
      @external_flag = flag
      self
    end

    def modal(options = true)
      @modal_config = options
      self
    end

    def data(hash)
      @payload_data = hash
      self
    end

    def to_h
      {
        "url" => @url,
        "method" => @http_method,
        "preserveScroll" => @preserve_scroll_flag,
        "preserveState" => @preserve_state_flag,
        "prefetch" => @prefetch_flag,
        "download" => @download_flag,
        "external" => @external_flag,
        "modal" => @modal_config,
        "data" => @payload_data
      }.compact
    end
  end
end
