*----------------------------------------------------------------------*
* Workflow ZCL_PO_WORKFLOW
* Purchase Order Approval Workflow
*
* Custom workflow class that orchestrates the PO approval process.
* Tightly coupled with ZCL_PO_APPROVAL and ZFM_LEGACY_APPROVAL.
*----------------------------------------------------------------------*
CLASS zcl_po_workflow DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    METHODS start_workflow
      IMPORTING
        iv_po_number TYPE ebeln
      RETURNING VALUE(rv_workflow_id) TYPE sysuuid_x16.

    METHODS get_workflow_status
      IMPORTING
        iv_workflow_id TYPE sysuuid_x16
      RETURNING VALUE(rv_status) TYPE char20.

    METHODS complete_step
      IMPORTING
        iv_workflow_id TYPE sysuuid_x16
        iv_step        TYPE i
        iv_decision    TYPE char10.

  PRIVATE SECTION.

    DATA: mv_current_step TYPE i.

    METHODS determine_approvers
      IMPORTING iv_po_number TYPE ebeln
      RETURNING VALUE(rt_approvers) TYPE STANDARD TABLE OF syuname.

    METHODS send_notification
      IMPORTING
        iv_approver TYPE syuname
        iv_po_number TYPE ebeln
        iv_message TYPE string.

ENDCLASS.

CLASS zcl_po_workflow IMPLEMENTATION.

  METHOD start_workflow.
    DATA: lo_approval TYPE REF TO zcl_po_approval.

    " Create approval instance — tight coupling
    CREATE OBJECT lo_approval
      EXPORTING
        iv_po_number = iv_po_number.

    " Determine approvers based on amount
    DATA(lt_approvers) = determine_approvers( iv_po_number ).

    " Start workflow steps
    mv_current_step = 1.

    " Notify first approver
    IF lines( lt_approvers ) > 0.
      send_notification(
        iv_approver  = lt_approvers[ 1 ]
        iv_po_number = iv_po_number
        iv_message   = |Please approve PO { iv_po_number }|
      ).
    ENDIF.

    " Generate workflow ID
    TRY.
        rv_workflow_id = cl_system_uuid=>create_uuid_x16_static( ).
      CATCH cx_uuid_error.
        " Fallback
    ENDTRY.
  ENDMETHOD.

  METHOD get_workflow_status.
    rv_status = COND #(
      WHEN mv_current_step = 0 THEN 'NOT_STARTED'
      WHEN mv_current_step > 0 THEN 'IN_PROGRESS'
      ELSE 'UNKNOWN'
    ).
  ENDMETHOD.

  METHOD complete_step.
    mv_current_step = mv_current_step + 1.
  ENDMETHOD.

  METHOD determine_approvers.
    " Hardcoded approver logic — should be configurable
    APPEND 'MANAGER01' TO rt_approvers.
    APPEND 'DIRECTOR01' TO rt_approvers.
  ENDMETHOD.

  METHOD send_notification.
    " Direct mail send — not using standard notification framework
    " FINDING: Should use SAP notification service
  ENDMETHOD.

ENDCLASS.
