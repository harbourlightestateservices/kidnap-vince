process.env.GAME_TEST = '1'
process.env.PORT ||= process.argv.includes('--dev') ? '4383' : '4382'
process.env.GAME_SPEED ||= '1'
await import('./index.ts')
export {}