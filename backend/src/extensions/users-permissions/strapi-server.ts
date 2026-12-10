import type { Core } from "@strapi/strapi";

const DOMINIO_ADMIN = "@admin.com";

type AuthContext = {
  body?: {
    jwt?: string;
    user?: {
      id?: number;
      email?: string;
      role?: {
        id: number;
        name: string;
        type: string;
      };
    };
  };
};

type AuthController = {
  callback: (ctx: AuthContext) => Promise<void>;
  register: (ctx: AuthContext) => Promise<void>;
  [key: string]: unknown;
};

type UsersPermissionsPlugin = {
  controllers: {
    auth:
      | AuthController
      | ((deps: { strapi: Core.Strapi }) => AuthController);
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

function ehEmailAdmin(email?: string | null): boolean {
  return (
    typeof email === "string" &&
    email.trim().toLowerCase().endsWith(DOMINIO_ADMIN)
  );
}

async function sincronizarRoleAdmin(
  strapi: Core.Strapi,
  userId: number,
  email?: string,
) {
  if (!ehEmailAdmin(email)) return null;

  const adminRole = await strapi.db
    .query("plugin::users-permissions.role")
    .findOne({ where: { type: "administrador" } });

  if (!adminRole) return null;

  const usuarioAtual = await strapi.db
    .query("plugin::users-permissions.user")
    .findOne({
      where: { id: userId },
      populate: ["role"],
    });

  if (usuarioAtual?.role?.id !== adminRole.id) {
    await strapi
      .plugin("users-permissions")
      .service("user")
      .edit(userId, { role: adminRole.id });
  }

  return {
    id: adminRole.id as number,
    name: adminRole.name as string,
    type: adminRole.type as string,
  };
}

async function resolverRoleUsuario(
  strapi: Core.Strapi,
  userId: number,
  email?: string,
) {
  if (ehEmailAdmin(email)) {
    const adminRole = await sincronizarRoleAdmin(strapi, userId, email);
    if (adminRole) return adminRole;
  }

  const usuarioAtual = await strapi.db
    .query("plugin::users-permissions.user")
    .findOne({
      where: { id: userId },
      populate: ["role"],
    });

  if (!usuarioAtual?.role) return null;

  return {
    id: usuarioAtual.role.id as number,
    name: usuarioAtual.role.name as string,
    type: usuarioAtual.role.type as string,
  };
}

export default (plugin: UsersPermissionsPlugin) => {
  const originalAuth = plugin.controllers.auth;

  plugin.controllers.auth = ({ strapi }: { strapi: Core.Strapi }) => {
    const controller =
      typeof originalAuth === "function"
        ? originalAuth({ strapi })
        : originalAuth;

    const originalCallback = controller.callback;
    const originalRegister = controller.register;

    return {
      ...controller,

      async callback(ctx: AuthContext) {
        await originalCallback(ctx);

        const user = ctx.body?.user;
        if (user?.id) {
          const role = await resolverRoleUsuario(strapi, user.id, user.email);
          if (role) {
            user.role = role;
          }
        }
      },

      async register(ctx: AuthContext) {
        await originalRegister(ctx);

        const user = ctx.body?.user;
        if (user?.id) {
          const role = await resolverRoleUsuario(strapi, user.id, user.email);
          if (role) {
            user.role = role;
          }
        }
      },
    };
  };

  return plugin;
};
