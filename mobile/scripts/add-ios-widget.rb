#!/usr/bin/env ruby
# Cria o alvo "JunoWidgets" (extensão de widgets) no projeto Xcode e liga o App Group ao app.
# Rode depois de `npx cap sync ios`:  ruby scripts/add-ios-widget.rb
# É idempotente. Em build assinado, o App Group "group.br.com.cmsolucoes.juno" precisa existir na conta Apple Developer.
require 'xcodeproj'

raiz = File.expand_path('..', __dir__)
proj_path = File.join(raiz, 'ios/App/App.xcodeproj')
proj = Xcodeproj::Project.open(proj_path)
app = proj.targets.find { |t| t.name == 'App' }

# Manifesto de privacidade exigido pela App Store (idempotente).
unless proj.files.any? { |f| f.path == 'PrivacyInfo.xcprivacy' }
  ref = proj.main_group['App'].new_file('PrivacyInfo.xcprivacy')
  app.resources_build_phase.add_file_reference(ref)
end

if proj.targets.any? { |t| t.name == 'JunoWidgets' }
  proj.save
  exit 0
end
bundle = 'br.com.cmsolucoes.juno'
ext = proj.new_target(:app_extension, 'JunoWidgets', :ios, '14.0')
ext.add_system_framework('WidgetKit')
ext.add_system_framework('SwiftUI')

grupo = proj.main_group.new_group('JunoWidgets', '../JunoWidgets')
swift = grupo.new_file('JunoWidgets.swift')
grupo.new_file('Info.plist')
ent = grupo.new_file('JunoWidgets.entitlements')
ext.add_file_references([swift])

ext.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER'] = "#{bundle}.widgets"
  s['INFOPLIST_FILE'] = '../JunoWidgets/Info.plist'
  s['CODE_SIGN_ENTITLEMENTS'] = '../JunoWidgets/JunoWidgets.entitlements'
  s['SWIFT_VERSION'] = '5.0'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '14.0'
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['SKIP_INSTALL'] = 'YES'
  s['LD_RUNPATH_SEARCH_PATHS'] = '$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks'
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['CURRENT_PROJECT_VERSION'] = '1'
  s['MARKETING_VERSION'] = '1.0'
end

app.build_configurations.each do |c|
  c.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
end
proj.main_group['App'].new_file('App.entitlements') rescue nil

app.add_dependency(ext)
fase = app.new_copy_files_build_phase('Embed Foundation Extensions')
fase.dst_subfolder_spec = '13'
ref = fase.add_file_reference(ext.product_reference)
ref.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }

proj.save
puts 'Alvo JunoWidgets criado.'
