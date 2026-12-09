# frozen_string_literal: true

require 'json'

USAGE = 'usage: ruby scripts/lane_keys_ruby_probe.rb <pubid-checkout> < inputs.tsv'
CHECKOUT = ARGV[0] or raise USAGE
$LOAD_PATH.unshift File.expand_path('lib', CHECKOUT)
require 'pubid'

ALL_PARTS_SUFFIXES = [' (all parts)', '（規格群）'].freeze

def flavor_module(flavor)
  Pubid.const_get(flavor.split('_').map(&:capitalize).join)
end

def lane_render(identifier, flavor)
  flavor == 'tgpp' ? identifier.to_s(with_publisher: true) : identifier.to_s
end

def norm(text)
  text.upcase.delete(' ')
end

def without_all_parts_suffix(text)
  ALL_PARTS_SUFFIXES.reduce(text) { |result, suffix| result.delete_suffix(suffix) }
end

def lane_row(flavor, input)
  identifier = flavor_module(flavor).parse(input)
  {
    'dated' => norm(lane_render(identifier, flavor)),
    'undated' => norm(lane_render(identifier.exclude(:year), flavor)),
    'all_parts' => norm(without_all_parts_suffix(lane_render(identifier.to_all_parts, flavor)))
  }
rescue StandardError, NotImplementedError => e
  { 'error' => e.class.name }
end

$stdin.set_encoding(Encoding::UTF_8)
$stdin.each_line do |line|
  flavor, input = line.chomp.split("\t", 2)
  puts JSON.generate({ 'flavor' => flavor, 'input' => input }.merge(lane_row(flavor, input)))
end
