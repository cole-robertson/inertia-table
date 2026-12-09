# frozen_string_literal: true

module InertiaTable
  class Image
    def self.make(url = nil)
      new(url)
    end

    def initialize(url = nil)
      @url = url
      @alt = nil
      @title = nil
      @size = "sm"
      @shape = "rounded"
      @position = "start"
      @icon = nil
    end

    def to(url)
      @url = url
      self
    end
    alias url to

    def alt(text)
      @alt = text
      self
    end

    def title(text)
      @title = text
      self
    end

    def size(val)
      @size = val.to_s
      self
    end

    def shape(val)
      @shape = val.to_s
      self
    end

    def circle
      shape("circle")
    end

    def square
      shape("square")
    end

    def position(val)
      @position = val.to_s
      self
    end

    def icon(name)
      @icon = name
      self
    end

    def to_h
      {
        "url" => @url.to_s,
        "alt" => @alt,
        "title" => @title,
        "size" => @size,
        "shape" => @shape,
        "position" => @position,
        "icon" => @icon
      }.compact
    end
  end
end
