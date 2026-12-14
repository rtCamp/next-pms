from next_pms.install import create_default_delivery_accelerators
from next_pms.setup import install


def execute():
    create_default_delivery_accelerators()
    install()
