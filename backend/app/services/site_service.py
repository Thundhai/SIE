import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.organization import Organization
from app.models.site import Site
from app.schemas.site import SiteCreate
from app.services.audit_service import AuditAction, audit_service
from app.services.base import TenantScopedRepository


class SiteNameTakenError(ValueError):
    """The organization already has a site with this name."""


class SiteService(TenantScopedRepository[Site, SiteCreate]):
    def __init__(self) -> None:
        super().__init__(Site)

    def create(
        self,
        db: Session,
        *,
        organization_id: uuid.UUID,
        obj_in: SiteCreate,
        actor_user_id: uuid.UUID | None = None,
    ) -> Site:
        """Add a site. Names are unique within an organization, ignoring
        case: people pick a site by its name, so two alike could not be told
        apart. The organization row is locked so that two people adding the
        same site at once cannot both succeed."""
        db.execute(select(Organization.id).where(Organization.id == organization_id).with_for_update())
        taken = db.execute(
            select(Site.id)
            .where(
                Site.organization_id == organization_id,
                func.lower(func.trim(Site.name)) == func.lower(obj_in.name),
            )
            .limit(1)
        ).scalar_one_or_none()
        if taken is not None:
            db.rollback()
            raise SiteNameTakenError(f'This organization already has a site called "{obj_in.name}".')

        site = Site(organization_id=organization_id, **obj_in.model_dump())
        db.add(site)
        db.flush()
        audit_service.log(
            db,
            action=AuditAction.SITE_CREATED,
            resource_type="Site",
            resource_id=site.id,
            organization_id=organization_id,
            user_id=actor_user_id,
            metadata={"name": site.name},
            commit=False,
        )
        db.commit()
        db.refresh(site)
        return site


site_service = SiteService()
