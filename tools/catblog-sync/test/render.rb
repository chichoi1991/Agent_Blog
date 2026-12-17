# tools/catblog-sync/test/render.rb — differential.test.mjs 가 쓰는 렌더 도우미(kramdown GFM). GitHub Pages 가 쓰는 gem 버전과 같게 맞춰 쓴다:
#   gem install kramdown -v 2.4.0 && gem install kramdown-parser-gfm -v 1.1.0 && gem install rouge -v 3.30.0 && gem install liquid -v 4.0.4
# 사용: ruby render.rb cases.json out.json   (cases: [{id, md}], out: [{id, html|error}])
require 'json'
require 'kramdown'
require 'kramdown-parser-gfm'
require 'liquid'
module CatFilters
  def relative_url(input); "/Agent_Blog" + input.to_s; end
end
Liquid::Template.register_filter(CatFilters)
cases = JSON.parse(File.read(ARGV[0], encoding: 'UTF-8'))
out = cases.map do |c|
  begin
    rendered = Liquid::Template.parse(c['md']).render({})
    html = Kramdown::Document.new(rendered, input: 'GFM', hard_wrap: false, auto_ids: true, entity_output: 'as_char', syntax_highlighter: 'rouge').to_html
    { 'id' => c['id'], 'html' => html }
  rescue => e
    { 'id' => c['id'], 'error' => "#{e.class}: #{e.message}" }
  end
end
File.write(ARGV[1], JSON.generate(out), encoding: 'UTF-8')
