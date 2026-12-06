import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import ts from 'typescript'

const sourceRoot = resolve(process.cwd(), 'api/src')
function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(directory, entry.name)) : [join(directory, entry.name)],
  )
}
function calls(node: ts.Node) {
  return ts.canHaveDecorators(node)
    ? (ts.getDecorators(node) || [])
        .map((decorator) => decorator.expression)
        .filter(ts.isCallExpression)
    : []
}
function argument(call: ts.CallExpression | undefined): string {
  const value = call?.arguments[0]
  return value && ts.isStringLiteral(value) ? value.text : ''
}
function source(file: string) {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
}
export function entityColumnsFromSource() {
  return files(sourceRoot)
    .filter((file) => file.endsWith('.entity.ts'))
    .flatMap((file) => {
      const parsed = source(file)
      return parsed.statements.filter(ts.isClassDeclaration).flatMap((model) => {
        const entity = calls(model).find((call) => call.expression.getText(parsed) === 'Entity')
        if (!entity) return []
        const columns = model.members.filter(ts.isPropertyDeclaration).flatMap((property) => {
          const column = calls(property).find((call) =>
            ['Column', 'PrimaryColumn', 'PrimaryGeneratedColumn'].includes(
              call.expression.getText(parsed),
            ),
          )
          if (!column) return []
          const options = column.arguments.find(ts.isObjectLiteralExpression)
          const name = options?.properties.find(
            (option) => ts.isPropertyAssignment(option) && option.name.getText(parsed) === 'name',
          )
          return [
            name && ts.isPropertyAssignment(name) && ts.isStringLiteral(name.initializer)
              ? name.initializer.text
              : property.name.getText(parsed),
          ]
        })
        return [{ name: argument(entity), model: model.name!.text, columns: columns.sort() }]
      })
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}
export function routesFromSource() {
  return files(sourceRoot)
    .filter((file) => file.endsWith('.controller.ts'))
    .flatMap((file) => {
      const parsed = source(file)
      return parsed.statements.filter(ts.isClassDeclaration).flatMap((model) => {
        const controller = calls(model).find(
          (call) => call.expression.getText(parsed) === 'Controller',
        )
        if (!controller) return []
        return model.members.filter(ts.isMethodDeclaration).flatMap((method) => {
          const route = calls(method).find((call) =>
            ['Get', 'Post', 'Put', 'Patch', 'Delete'].includes(call.expression.getText(parsed)),
          )
          if (!route) return []
          const verb = route.expression.getText(parsed).toUpperCase()
          const httpCode = calls(method).find(
            (call) => call.expression.getText(parsed) === 'HttpCode',
          )
          const code = httpCode?.arguments[0]
          if (code && !ts.isNumericLiteral(code))
            throw new Error('Extend route status extraction for enum HttpCode values')
          return [
            {
              method: verb,
              path:
                '/' +
                [argument(controller), argument(route)]
                  .join('/')
                  .split('/')
                  .filter(Boolean)
                  .join('/'),
              status: code ? Number(code.text) : verb === 'POST' ? 201 : 200,
              source: 'api/src/' + relative(sourceRoot, file),
              handler: method.name.getText(parsed),
            },
          ]
        })
      })
    })
    .sort((a, b) => `${a.method} ${a.path}`.localeCompare(`${b.method} ${b.path}`))
}
