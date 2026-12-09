# frozen_string_literal: true

require "csv"
require "json"

module InertiaTable
  class Export
    FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"].freeze

    attr_reader :key, :label, :format, :filename, :queued_flag, :selected_only_flag,
                :icon_name, :allow_formulas_flag, :authorize_proc, :queue_job_proc,
                :custom_handler, :data_attributes_hash, :meta_hash

    def self.make(
      label: nil,
      filename: nil,
      format: :csv,
      key: nil,
      queued: false,
      selected_only: false,
      allow_formulas: false,
      icon: "download"
    )
      new(
        label: label,
        filename: filename,
        format: format,
        key: key,
        queued: queued,
        selected_only: selected_only,
        allow_formulas: allow_formulas,
        icon: icon
      )
    end

    def initialize(
      label: nil,
      filename: nil,
      format: :csv,
      key: nil,
      queued: false,
      selected_only: false,
      allow_formulas: false,
      icon: "download"
    )
      @format = format.to_s.downcase
      @label = label || "#{@format.upcase} Export"
      @key = (key || @label.parameterize(separator: "_")).to_s
      @filename = filename || "export.#{@format}"
      @queued_flag = queued
      @selected_only_flag = selected_only
      @allow_formulas_flag = allow_formulas
      @icon_name = icon
      @authorize_proc = nil
      @queue_job_proc = nil
      @custom_handler = nil
      @data_attributes_hash = {}
      @meta_hash = {}
    end

    def allow_formulas(flag = true)
      @allow_formulas_flag = flag
      self
    end

    def queued(flag = true, &job_block)
      @queued_flag = flag
      @queue_job_proc = job_block if job_block
      self
    end

    def selected_only(flag = true)
      @selected_only_flag = flag
      self
    end

    def authorize(&block)
      @authorize_proc = block
      self
    end

    def handle(&block)
      @custom_handler = block
      self
    end

    def data_attributes(attrs)
      @data_attributes_hash = attrs.transform_keys(&:to_s).transform_values(&:to_s)
      self
    end

    def meta(hash)
      @meta_hash = @meta_hash.merge(hash)
      self
    end

    def sanitize_cell(value)
      return "" if value.nil?

      str = value.to_s
      return str if @allow_formulas_flag || str.empty?

      FORMULA_PREFIXES.any? { |p| str.start_with?(p) } ? "'#{str}" : str
    end

    def generate(columns:, rows:, value_reader:)
      exportable_cols = columns.reject(&:exclude_export_flag)
      headers = exportable_cols.map { |c| sanitize_cell(c.header) }
      data_rows = rows.map do |record|
        exportable_cols.map do |col|
          raw = value_reader.call(record, col.attribute)
          val = col.export_formatter ? col.export_formatter.call(raw, record) : col.format_value(raw, record)
          sanitize_cell(val)
        end
      end

      case @format
      when "csv"
        content = CSV.generate do |csv|
          csv << headers
          data_rows.each { |r| csv << r }
        end
        { data: content, content_type: "text/csv; charset=utf-8", filename: @filename }
      when "json"
        payload = rows.map do |record|
          exportable_cols.each_with_object({}) do |col, h|
            raw = value_reader.call(record, col.attribute)
            h[col.attribute] = col.export_formatter ? col.export_formatter.call(raw, record) : col.format_value(raw, record)
          end
        end
        { data: JSON.pretty_generate(payload), content_type: "application/json; charset=utf-8", filename: @filename }
      when "xlsx"
        require "caxlsx"
        pkg = Axlsx::Package.new
        pkg.workbook.add_worksheet(name: "Export") do |sheet|
          sheet.add_row(headers, types: Array.new(headers.length, :string))
          data_rows.each { |r| sheet.add_row(r, types: Array.new(r.length, :string)) }
        end
        {
          data: pkg.to_stream.read,
          content_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          filename: @filename
        }
      when "pdf"
        require "prawn"
        require "prawn/table"
        pdf = Prawn::Document.new(page_layout: :landscape)
        pdf.table([headers] + data_rows, header: true, cell_style: { size: 8 })
        { data: pdf.render, content_type: "application/pdf", filename: @filename }
      else
        raise ArgumentError, "Unsupported export format: #{@format}"
      end
    end

    def to_h
      {
        "key" => @key,
        "label" => @label,
        "format" => @format,
        "filename" => @filename,
        "queued" => @queued_flag,
        "selectedOnly" => @selected_only_flag,
        "icon" => @icon_name,
        "dataAttributes" => @data_attributes_hash,
        "meta" => @meta_hash
      }
    end
  end
end
