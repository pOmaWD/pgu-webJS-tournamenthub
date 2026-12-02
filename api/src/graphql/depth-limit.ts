import { GraphQLError, ValidationRule } from 'graphql';

export function depthLimit(max: number): ValidationRule {
  return (context) => {
    let depth = 0;
    return {
      SelectionSet: {
        enter() {
          depth += 1;
          if (depth > max) {
            context.reportError(
              new GraphQLError(`Запрос слишком вложенный (максимум ${max})`, {
                extensions: { code: 'QUERY_TOO_DEEP' },
              }),
            );
          }
        },
        leave() {
          depth -= 1;
        },
      },
    };
  };
}
