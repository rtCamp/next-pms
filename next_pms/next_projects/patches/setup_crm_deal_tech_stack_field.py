from next_pms.install import setup_crm_deal_tech_stack_layout
from next_pms.setup import install


def execute():
    install()
    setup_crm_deal_tech_stack_layout()
