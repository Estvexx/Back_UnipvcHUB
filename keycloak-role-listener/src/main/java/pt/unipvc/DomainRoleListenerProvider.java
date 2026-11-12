package pt.unipvc;

import java.util.Locale;
import java.util.Map;

import org.keycloak.events.Event;
import org.keycloak.events.EventListenerProvider;
import org.keycloak.events.EventType;
import org.keycloak.events.admin.AdminEvent;
import org.keycloak.models.ClientModel;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.RealmModel;
import org.keycloak.models.RoleModel;
import org.keycloak.models.UserModel;

public class DomainRoleListenerProvider implements EventListenerProvider {

    private static final System.Logger LOG =
        System.getLogger(DomainRoleListenerProvider.class.getName());

    private static final String REALM_NAME = System.getenv()
        .getOrDefault("KEYCLOAK_REALM", "")
        .trim()
        .toLowerCase(Locale.ROOT);

    private static final String CLIENT_ID = System.getenv()
        .getOrDefault("KEYCLOAK_CLIENT", "")
        .trim();

    private static final Map<String, String> DOMAIN_ROLES = Map.of(
        "ipvc.pt", "user",
        "este.ipvc.pt", "staff"
    );

    private static final String TEST_STAFF_EMAIL = System.getenv()
        .getOrDefault("UNIPVC_TEST_STAFF_EMAIL", "")
        .trim()
        .toLowerCase(Locale.ROOT);

    private final KeycloakSession session;

    public DomainRoleListenerProvider(KeycloakSession session) {
        this.session = session;
    }

    @Override
    public void onEvent(Event event) {
        if (event.getType() != EventType.VERIFY_EMAIL
            || event.getRealmId() == null
            || event.getUserId() == null) {
            return;
        }

        RealmModel realm = session.realms().getRealm(event.getRealmId());
        if (realm == null
            || REALM_NAME.isEmpty()
            || !REALM_NAME.equals(realm.getName().trim().toLowerCase(Locale.ROOT))) {
            return;
        }

        UserModel user = session.users().getUserById(realm, event.getUserId());
        if (user == null || !user.isEmailVerified() || user.getEmail() == null) {
            return;
        }

        String email = user.getEmail().trim().toLowerCase(Locale.ROOT);
        int at = email.lastIndexOf('@');
        if (at <= 0 || at == email.length() - 1) {
            return;
        }

        String domain = email.substring(at + 1);
        String roleName = DOMAIN_ROLES.get(domain);

        if ("gmail.com".equals(domain) && email.equals(TEST_STAFF_EMAIL)) {
            roleName = "staff";
        }

        if (roleName == null) {
            return;
        }

        ClientModel client = realm.getClientByClientId(CLIENT_ID);
        RoleModel role = client == null ? null : client.getRole(roleName);

        if (role == null) {
            LOG.log(System.Logger.Level.WARNING,
                "Role {0} do client {1} indisponível.", roleName, CLIENT_ID);
            return;
        }

        if (!user.hasRole(role)) {
            user.grantRole(role);
            LOG.log(System.Logger.Level.INFO,
                "Role {0} atribuída ao utilizador {1}.", roleName, user.getId());
        }

        for (String assignedRoleName : DOMAIN_ROLES.values()) {
            if (!assignedRoleName.equals(roleName)) {
                RoleModel assignedRole = client.getRole(assignedRoleName);
                if (assignedRole != null && user.hasRole(assignedRole)) {
                    user.deleteRoleMapping(assignedRole);
                }
            }
        }
    }

    @Override
    public void onEvent(AdminEvent event, boolean includeRepresentation) {
    }

    @Override
    public void close() {
    }
}
