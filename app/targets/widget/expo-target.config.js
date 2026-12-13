/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'ScriptoriumWidget',
  displayName: 'Scriptorium',
  deploymentTarget: '17.0',
  colors: { $accent: '#B48A2C', $widgetBackground: '#FBF0CF' },
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
